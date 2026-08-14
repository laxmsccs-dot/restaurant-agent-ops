/**
 * Orchestrator — routes to Menu, Order, Payment, Stock, or Insights agent.
 */

import { decideRoute } from './routeDecide.js';
import { runMenuAgent } from './menuAgent.js';
import { runOrderAgent } from './orderAgent.js';
import { runInsightsAgent } from './insightsAgent.js';
import { runPaymentAgent } from './paymentAgent.js';
import { runStockAgent } from './stockAgent.js';
import { AGENT_NAMES } from './names.js';
import {
  canAskInsightsAgent,
  canManagePayments,
  canManageStock,
} from '../auth/roles.js';

export async function runOrchestrator(message, options = {}) {
  const text = (message || '').trim();
  const role = options.role || 'owner';

  if (!text) {
    return {
      agent: AGENT_NAMES.ORCHESTRATOR,
      routedTo: null,
      reply:
        'One chat for staff. Try menu, orders, “Table 6 paid by UPI”, “purchased 10 kg rice”, or (owner) insights.',
      mode: 'clarify',
    };
  }

  let route;
  let reason;
  let routeMode = 'rules';

  try {
    const res = await fetch('/api/orchestrator', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: text }),
    });
    if (!res.ok) throw new Error(`Orchestrator API ${res.status}`);
    const data = await res.json();
    route = data.route;
    reason = data.reason;
    routeMode = data.mode || 'rules';
  } catch {
    const local = decideRoute(text);
    route = local.route;
    reason = local.reason;
    routeMode = 'client-fallback';
  }

  if (route === 'menu') {
    const result = await runMenuAgent(text);
    return wrap(AGENT_NAMES.MENU, reason, routeMode, result, false);
  }

  if (route === 'order') {
    const result = await runOrderAgent(text);
    return wrap(AGENT_NAMES.ORDER, reason, routeMode, result, Boolean(result.wrote));
  }

  if (route === 'payment') {
    if (!canManagePayments(role)) {
      return {
        agent: AGENT_NAMES.ORCHESTRATOR,
        routedTo: AGENT_NAMES.PAYMENT,
        routeReason: reason,
        routeMode,
        reply:
          'Payments are for Owner / Staff. Switch role in the header, then try again.',
        mode: 'forbidden',
        wrote: false,
      };
    }
    const result = await runPaymentAgent(text);
    return wrap(AGENT_NAMES.PAYMENT, reason, routeMode, result, Boolean(result.wrote));
  }

  if (route === 'stock') {
    if (!canManageStock(role)) {
      return {
        agent: AGENT_NAMES.ORCHESTRATOR,
        routedTo: AGENT_NAMES.STOCK,
        routeReason: reason,
        routeMode,
        reply:
          'Stock is for Owner / Staff. Switch role in the header, then try again.',
        mode: 'forbidden',
        wrote: false,
      };
    }
    const result = await runStockAgent(text);
    return wrap(AGENT_NAMES.STOCK, reason, routeMode, result, Boolean(result.wrote));
  }

  if (route === 'insights') {
    if (!canAskInsightsAgent(role)) {
      return {
        agent: AGENT_NAMES.ORCHESTRATOR,
        routedTo: AGENT_NAMES.INSIGHTS,
        routeReason: reason,
        routeMode,
        reply:
          'Insights are owner-only. Switch the Role dropdown to Owner, then ask again.',
        mode: 'forbidden',
        wrote: false,
      };
    }
    const result = await runInsightsAgent(text);
    return wrap(AGENT_NAMES.INSIGHTS, reason, routeMode, result, false);
  }

  return {
    agent: AGENT_NAMES.ORCHESTRATOR,
    routedTo: null,
    routeReason: reason,
    routeMode,
    reply: reason,
    mode: 'clarify',
    wrote: false,
  };
}

function wrap(routedTo, reason, routeMode, result, wrote) {
  return {
    agent: AGENT_NAMES.ORCHESTRATOR,
    routedTo,
    routeReason: reason,
    routeMode,
    reply: result.reply,
    mode: result.mode,
    note: result.note,
    wrote,
    specialist: result,
  };
}
