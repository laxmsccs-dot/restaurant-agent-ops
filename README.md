# Restaurant Agent Ops

Multi-agent restaurant operations assistant — a learning project with cloud, DevOps, and AI agent architecture.

**No SMS / DLT / payment KYC required.**

---

## Week 1 learning map (what you learn each day)

| Day | What we build | What you learn | Why it matters |
|-----|---------------|----------------|----------------|
| **1** | Project scaffold, folders, Git, README, empty UI shell, env template | Project structure, Vite+React, cloud-ready layout, version control | Strong base → less rework later |
| **2** | Menu CRUD + **Menu Agent** | Firestore data model, server vs client, first specialist agent | Real data + AI reading your menu |
| **3** | Orders + **Order Agent** | Order lifecycle, writing to DB via agent tools | Core business flow (take order) |
| **4** | **Orchestrator** (one chat that routes) | Multi-agent routing, when to call which agent | Industry agent pattern |
| **5** | Order board UI + **Insights Agent** | Roles (owner/staff), dashboards, aggregation | Owner-facing business value |
| **6** | GitHub Actions CI/CD + deploy | DevOps: build → test → deploy on push | Cloud delivery, not just local demo |
| **7** | Polish, error handling, architecture docs, demo script | How to explain the system E2E | Interview / portfolio ready |

---

## Business roles (Week 1)

| Role | Access |
|------|--------|
| **Owner** | Menu edit, all orders, insights, chat |
| **Waiter / Staff** | View menu, create orders, update status, chat |
| **Kitchen** | View active orders, update status |
| **Customer** | Not in app (waiter captures order) |

---

## Architecture (Week 1 target)

```text
Browser (React)
    → API / Cloud Functions
        → Orchestrator Agent
            → Menu Agent      → Firestore (menu)
            → Order Agent     → Firestore (orders)
            → Insights Agent  → Firestore (aggregates)
```

---

## Day 6 status

CI builds on every push/PR. Deploy to **Firebase Hosting** runs on push to `main` (needs `FIREBASE_SERVICE_ACCOUNT` secret).

### Setup
Follow [`docs/SETUP_DAY6_DEPLOY.md`](docs/SETUP_DAY6_DEPLOY.md)

Expected live URL (after first successful deploy):
- https://restaurant-agent-ops.web.app
- https://restaurant-agent-ops.firebaseapp.com

### Run locally (unchanged)

```bash
npm.cmd run dev:all
```

Next: Day 7 — Polish + demo script.

---

## Functional test automation (Playwright + TypeScript)

Six business scenarios cover the app end to end: navigation, adding a dish, the
order board lifecycle, billing, orchestrator routing, and insights numbers.

```bash
npm run test:e2e          # headless run (builds the app first)
npm run test:e2e:ui       # interactive runner
npm run test:e2e:report   # open the last HTML report
npm run test:e2e -- --grep "mark as paid"
```

First time only: `npx playwright install chromium`.

**Why the tests never touch real data.** The suite builds with `vite build --mode
test`, and [`.env.test`](.env.test) blanks the `VITE_FIREBASE_*` keys. The app
falls back to `localStorage`, so each browser context starts from the same seeded
menu with no orders — deterministic runs, and nothing written to the live
Firestore project. `AppNav.assertIsolatedStorage()` fails the run if a
Firestore-configured build ever slips in.

Layout:

```text
tests/
  fixtures/app.ts     role seeding, print stubbing, confirm() handling
  pages/              page objects — all selectors live here
  data/testData.ts    seeded dishes and the dish added by the suite
  specs/              the six scenarios
```

Notes for whoever maintains this:

- Selectors use `data-testid`, so wording changes in the UI do not break tests.
- Delete and cancel-item use native `confirm()`. The fixture accepts dialogs;
  Playwright would otherwise dismiss them and silently skip the action.
- `window.print()` is replaced with a counter, so printing a bill never blocks on
  a native dialog.
- Expected money values are hard-coded (`₹280 food → ₹294 payable`) rather than
  recomputed with the app's own GST helper, so a bug in that helper is caught.

CI runs the suite on every push and PR, and `deploy` now depends on it — a red
suite blocks the Firebase deploy. The HTML report uploads as a build artifact.

---

## Learning MCP with this project

[`mcp/qaServer.js`](mcp/qaServer.js) is a small MCP server that exposes the suite
as tools, so a prompt like *"run the billing tests and tell me what failed"* turns
into real test runs.

| Tool | What it does |
|------|--------------|
| `list_scenarios` | Lists every scenario without running anything |
| `run_tests` | Runs the suite, optionally filtered by `grep` or `spec` |
| `last_run_summary` | Reads the last result file |
| `failure_details` | Error messages plus screenshot / video / trace paths |

It is registered in [`.cursor/mcp.json`](.cursor/mcp.json) and speaks JSON-RPC
over stdio — which is why all logging goes to stderr, leaving stdout for protocol
frames.

The concept worth remembering: **MCP is for interactive agent use, not CI.** CI
calls `npx playwright test` directly. MCP exists so a conversation can discover
and invoke the same automation. One suite, two entry points.

---

## Future enhancement (low rework)

**Payments (added):** Billing page + Payment Agent track paid/unpaid (cash/UPI/card) on orders — no payment gateway / KYC. Guest pays on a separate QR or cash; staff marks paid in the app. Bills include **5% GST** (CGST 2.5% + SGST 2.5% for Tamil Nadu intra-state).

**Stock (added):** Grocery inventory — purchase (stock in), use/waste (stock out), low-stock alerts, Stock Agent.

Same skeleton supports later: recipes (link menu → stock), staff HR, QR ordering, multi-restaurant, WhatsApp — as new modules, not a rewrite.
