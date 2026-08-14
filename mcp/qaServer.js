#!/usr/bin/env node
/**
 * QA MCP server — exposes the Playwright suite as tools an AI agent can call.
 *
 * MCP (Model Context Protocol) is a small JSON-RPC contract: a *client* (Cursor,
 * Claude Desktop, your own script) asks a *server* what tools it has, then calls
 * them by name with JSON arguments. This server is the bridge between a plain
 * English prompt ("run the billing tests and tell me what broke") and the
 * `playwright test` CLI.
 *
 * Transport is stdio, which means stdout carries JSON-RPC frames only —
 * everything human-readable must go to stderr.
 */

import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';

const require = createRequire(import.meta.url);
const PROJECT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PLAYWRIGHT_CLI = require.resolve('@playwright/test/cli');
const RESULTS_FILE = path.join(PROJECT_ROOT, 'test-results', 'results.json');
const HTML_REPORT = path.join(PROJECT_ROOT, 'playwright-report', 'index.html');

/** A full run builds the app and starts a preview server, so allow 10 minutes. */
const RUN_TIMEOUT_MS = 10 * 60 * 1000;

function log(message) {
  process.stderr.write(`[qa-mcp] ${message}\n`);
}

function runPlaywright(args, { timeout = RUN_TIMEOUT_MS } = {}) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [PLAYWRIGHT_CLI, ...args], {
      cwd: PROJECT_ROOT,
      env: { ...process.env, FORCE_COLOR: '0' },
    });

    let stdout = '';
    let stderr = '';
    let timedOut = false;

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill('SIGTERM');
    }, timeout);

    child.stdout.on('data', (chunk) => {
      stdout += chunk;
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk;
    });
    child.on('error', (error) => {
      clearTimeout(timer);
      resolve({ code: -1, stdout, stderr: String(error), timedOut });
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({ code, stdout, stderr, timedOut });
    });
  });
}

/** Playwright nests suites (file → describe → spec); flatten to a test list. */
function flattenSuites(suites, trail = []) {
  const out = [];
  for (const suite of suites ?? []) {
    const nextTrail = [...trail, suite.title].filter(Boolean);
    for (const spec of suite.specs ?? []) {
      const results = (spec.tests ?? []).flatMap((t) => t.results ?? []);
      const errors = results.flatMap((r) => r.errors ?? []).map((e) => e.message);
      out.push({
        file: spec.file ?? suite.file ?? '',
        line: spec.line ?? 0,
        group: trail.filter(Boolean).slice(1).join(' › '),
        title: spec.title,
        fullTitle: [...nextTrail.slice(1), spec.title].join(' › '),
        ok: spec.ok !== false,
        status: results[0]?.status ?? 'unknown',
        durationMs: results.reduce((sum, r) => sum + (r.duration ?? 0), 0),
        attempts: results.length,
        errors,
        attachments: results
          .flatMap((r) => r.attachments ?? [])
          .map((a) => ({ name: a.name, path: a.path })),
      });
    }
    out.push(...flattenSuites(suite.suites, nextTrail));
  }
  return out;
}

async function readReport() {
  try {
    return JSON.parse(await readFile(RESULTS_FILE, 'utf8'));
  } catch {
    return null;
  }
}

function summarize(report) {
  const stats = report.stats ?? {};
  const tests = flattenSuites(report.suites);
  return {
    startedAt: stats.startTime ?? null,
    durationMs: Math.round(stats.duration ?? 0),
    passed: stats.expected ?? 0,
    failed: stats.unexpected ?? 0,
    flaky: stats.flaky ?? 0,
    skipped: stats.skipped ?? 0,
    total: tests.length,
    tests,
  };
}

function text(payload) {
  const body = typeof payload === 'string' ? payload : JSON.stringify(payload, null, 2);
  return { content: [{ type: 'text', text: body }] };
}

const server = new McpServer({
  name: 'restaurant-ops-qa',
  version: '1.0.0',
});

server.registerTool(
  'list_scenarios',
  {
    title: 'List test scenarios',
    description:
      'List every functional scenario in the Playwright suite without running it. ' +
      'Returns the spec file, describe group and test title for each case.',
    inputSchema: {},
  },
  async () => {
    const { code, stdout, stderr } = await runPlaywright(
      ['test', '--list', '--reporter=json'],
      { timeout: 60_000 },
    );
    if (code !== 0 && !stdout.trim().startsWith('{')) {
      return text(`Could not list tests (exit ${code}).\n${stderr.slice(-2000)}`);
    }

    const report = JSON.parse(stdout.slice(stdout.indexOf('{')));
    const tests = flattenSuites(report.suites);
    const byFile = {};
    for (const t of tests) {
      const file = path.basename(t.file);
      byFile[file] ??= [];
      byFile[file].push(t.fullTitle);
    }
    return text({ total: tests.length, scenarios: byFile });
  },
);

server.registerTool(
  'run_tests',
  {
    title: 'Run functional tests',
    description:
      'Build the app in test mode and run the Playwright suite, optionally filtered. ' +
      'A full run takes about a minute. Returns pass/fail counts plus each failure. ' +
      'Use `grep` to match test titles (e.g. "mark as paid") or `spec` for one file ' +
      '(e.g. "04-billing-mark-paid").',
    inputSchema: {
      grep: z.string().optional().describe('Only run tests whose title matches this text'),
      spec: z.string().optional().describe('Only run this spec file (name or partial path)'),
    },
  },
  async ({ grep, spec }) => {
    const args = ['test'];
    if (spec) args.push(spec);
    if (grep) args.push('--grep', grep);

    log(`running: playwright ${args.join(' ')}`);
    const { code, stderr, timedOut } = await runPlaywright(args);

    if (timedOut) {
      return text('The run was killed after 10 minutes. The preview server may have failed to start.');
    }

    const report = await readReport();
    if (!report) {
      return text(
        `The run finished with exit code ${code} but produced no JSON report.\n${stderr.slice(-2000)}`,
      );
    }

    const summary = summarize(report);
    const failures = summary.tests.filter((t) => !t.ok);
    const missingBrowser = failures.some((t) =>
      t.errors.some((e) => e.includes("Executable doesn't exist")),
    );

    return text({
      exitCode: code,
      filter: { grep: grep ?? null, spec: spec ?? null },
      passed: summary.passed,
      failed: summary.failed,
      flaky: summary.flaky,
      skipped: summary.skipped,
      durationMs: summary.durationMs,
      failures: failures.map((t) => ({
        test: t.fullTitle,
        file: path.basename(t.file),
        errors: t.errors,
      })),
      ...(missingBrowser
        ? {
            hint:
              'Chromium is not installed where this process can see it. Run ' +
              '`npx playwright install chromium`, and if browsers live outside the default ' +
              'location, pass PLAYWRIGHT_BROWSERS_PATH through to this MCP server.',
          }
        : {}),
      htmlReport: HTML_REPORT,
    });
  },
);

server.registerTool(
  'last_run_summary',
  {
    title: 'Summarise the last run',
    description:
      'Read the most recent Playwright result file without running anything. ' +
      'Useful right after a CI run or a local run to see what passed.',
    inputSchema: {
      includePassed: z
        .boolean()
        .optional()
        .describe('Include the titles of passing tests (default false)'),
    },
  },
  async ({ includePassed = false }) => {
    const report = await readReport();
    if (!report) {
      return text('No previous run found. Call run_tests first.');
    }

    const summary = summarize(report);
    return text({
      startedAt: summary.startedAt,
      durationMs: summary.durationMs,
      passed: summary.passed,
      failed: summary.failed,
      flaky: summary.flaky,
      skipped: summary.skipped,
      tests: summary.tests
        .filter((t) => includePassed || !t.ok)
        .map((t) => ({
          test: t.fullTitle,
          file: path.basename(t.file),
          status: t.status,
          durationMs: t.durationMs,
        })),
      htmlReport: HTML_REPORT,
    });
  },
);

server.registerTool(
  'failure_details',
  {
    title: 'Explain the failures',
    description:
      'Return the full error message, retry count and saved artefacts (screenshot, ' +
      'video, trace) for every failing test in the last run.',
    inputSchema: {},
  },
  async () => {
    const report = await readReport();
    if (!report) {
      return text('No previous run found. Call run_tests first.');
    }

    const failures = summarize(report).tests.filter((t) => !t.ok);
    if (failures.length === 0) {
      return text('The last run had no failures.');
    }

    return text(
      failures.map((t) => ({
        test: t.fullTitle,
        file: `${path.basename(t.file)}:${t.line}`,
        status: t.status,
        attempts: t.attempts,
        errors: t.errors,
        artefacts: t.attachments,
      })),
    );
  },
);

const transport = new StdioServerTransport();
await server.connect(transport);
log('ready — tools: list_scenarios, run_tests, last_run_summary, failure_details');
