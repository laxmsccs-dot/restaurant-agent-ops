/**
 * Insights Agent — owner-facing summaries from order data (reads + aggregates).
 */

import { listOrders } from '../services/orderService.js';
import { summarizeOrders } from '../services/insightsService.js';
import { AGENT_NAMES } from './names.js';

export async function runInsightsAgent(message) {
  const orders = await listOrders();
  const summary = summarizeOrders(orders);
  const text = (message || '').trim();

  try {
    const res = await fetch('/api/insights-agent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: text, summary, orderCount: orders.length }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || `Server error ${res.status}`);
    }
    const data = await res.json();
    return {
      agent: AGENT_NAMES.INSIGHTS,
      reply: data.reply,
      mode: data.mode,
      summary,
    };
  } catch (error) {
    return {
      agent: AGENT_NAMES.INSIGHTS,
      reply: answerInsightsFromRules(text, summary),
      mode: 'client-fallback',
      summary,
      note: error.message,
    };
  }
}

export function answerInsightsFromRules(message, summary) {
  const q = (message || '').toLowerCase();
  const s = summary || summarizeOrders([]);

  if (!s.orderCount) {
    return 'No orders recorded for today yet. Create a few orders, then ask again.';
  }

  if (/sold most|top|popular|best.?sell/.test(q)) {
    if (!s.topDish) return 'No dish sales to rank yet today.';
    return `Top seller today: ${s.topDish.name} (${s.topDish.qty} sold, ₹${s.topDish.revenue}).`;
  }

  if (/revenue|sales|earn|money|total/.test(q)) {
    return `Today’s sales: ${s.orderCount} orders, ${s.itemCount} items, ₹${s.revenue} revenue.`;
  }

  if (/status|kitchen|board|progress/.test(q)) {
    const b = s.byStatus;
    return `Today by status — new: ${b.new}, preparing: ${b.preparing}, ready: ${b.ready}, served: ${b.served}.`;
  }

  // Default owner briefing
  const top = s.topDish
    ? `Top dish: ${s.topDish.name} (${s.topDish.qty}×).`
    : 'No top dish yet.';
  return `Today: ${s.orderCount} orders, ₹${s.revenue} revenue. ${top}`;
}
