/**
 * Payment Agent — mark paid / unpaid / show bills (no gateway).
 */

import {
  getLatestOrderForTable,
  markOrderPaid,
  markOrderUnpaid,
  listBillsToday,
  formatBillLine,
  summarizePayments,
} from '../services/paymentService.js';
import { listOrders } from '../services/orderService.js';
import { AGENT_NAMES } from './names.js';
import { parsePaymentMessage } from './paymentParse.js';

export { parsePaymentMessage };

async function applyParsed(parsed) {
  if (parsed.action === 'list_unpaid') {
    const { summary } = await listBillsToday();
    if (!summary.unpaidOrders.length) {
      return { reply: 'No unpaid bills today. All clear.', wrote: false };
    }
    const lines = summary.unpaidOrders.map(formatBillLine).join('\n');
    return {
      reply: `${summary.unpaidCount} unpaid (₹${summary.unpaidTotal} due):\n${lines}`,
      wrote: false,
    };
  }

  if (parsed.action === 'summary') {
    const orders = await listOrders();
    const s = summarizePayments(orders);
    return {
      reply: `Today: food ₹${s.foodSubtotal} + CGST ₹${s.cgstTotal} + SGST ₹${s.sgstTotal} = billed ₹${s.billed} · collected ₹${s.collected} · unpaid ₹${s.unpaidTotal} (${s.unpaidCount} bills). Methods — cash ₹${s.byMethod.cash}, UPI ₹${s.byMethod.upi}, card ₹${s.byMethod.card}, credit ₹${s.byMethod.credit}.`,
      wrote: false,
    };
  }

  if (parsed.action === 'bill' && parsed.tableNumber) {
    const order = await getLatestOrderForTable(parsed.tableNumber);
    if (!order) {
      return {
        reply: `No order found for Table ${parsed.tableNumber}.`,
        wrote: false,
      };
    }
    return {
      reply: `Bill — ${formatBillLine(order)}. Kitchen status: ${order.status}.`,
      wrote: false,
      orderId: order.id,
    };
  }

  if (parsed.action === 'paid' && parsed.tableNumber) {
    const order = await getLatestOrderForTable(parsed.tableNumber);
    if (!order) {
      return {
        reply: `No order found for Table ${parsed.tableNumber}.`,
        wrote: false,
      };
    }
    const updated = await markOrderPaid(order.id, {
      method: parsed.method || 'cash',
      paidAmount: parsed.paidAmount ?? order.total,
    });
    return {
      reply: `${parsed.reply} Done — ${formatBillLine(updated)}.`,
      wrote: true,
      orderId: updated.id,
    };
  }

  if (parsed.action === 'unpaid' && parsed.tableNumber) {
    const order = await getLatestOrderForTable(parsed.tableNumber);
    if (!order) {
      return {
        reply: `No order found for Table ${parsed.tableNumber}.`,
        wrote: false,
      };
    }
    const updated = await markOrderUnpaid(order.id);
    return {
      reply: `Payment cleared for Table ${parsed.tableNumber}. Now unpaid — ${formatBillLine(updated)}.`,
      wrote: true,
      orderId: updated.id,
    };
  }

  return { reply: parsed.reply, wrote: false };
}

export async function runPaymentAgent(message) {
  const text = (message || '').trim();

  if (!text) {
    return {
      agent: AGENT_NAMES.PAYMENT,
      reply:
        'Try: “Table 6 paid by UPI”, “bill for table 4”, or “show unpaid bills”.',
    };
  }

  try {
    const res = await fetch('/api/payment-agent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: text }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || `Server error ${res.status}`);
    }

    const data = await res.json();
    const applied = await applyParsed(data);
    return {
      agent: AGENT_NAMES.PAYMENT,
      reply: applied.reply,
      mode: data.mode,
      note: data.note,
      wrote: applied.wrote,
      orderId: applied.orderId,
    };
  } catch (error) {
    const parsed = parsePaymentMessage(text);
    try {
      const applied = await applyParsed(parsed);
      return {
        agent: AGENT_NAMES.PAYMENT,
        reply: applied.reply,
        mode: 'client-fallback',
        wrote: applied.wrote,
        orderId: applied.orderId,
        note: error.message,
      };
    } catch (applyErr) {
      return {
        agent: AGENT_NAMES.PAYMENT,
        reply: applyErr.message || parsed.reply,
        mode: 'client-fallback',
        wrote: false,
        note: error.message,
      };
    }
  }
}
