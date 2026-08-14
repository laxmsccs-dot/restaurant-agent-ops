/**
 * Payment / billing helpers — tracks paid vs unpaid on orders.
 * No payment gateway: staff confirms cash / UPI / card outside the app.
 * Bills include 5% GST (CGST 2.5% + SGST 2.5% for Tamil Nadu intra-state).
 */

import { listOrders } from './orderService.js';
import { isToday } from './insightsService.js';
import { formatGstBreakdown, GST_CONFIG } from './gst.js';

export {
  markOrderPaid,
  markOrderUnpaid,
  getLatestOrderForTable,
  PAYMENT_STATUSES,
  PAYMENT_METHODS,
} from './orderService.js';

export { GST_CONFIG, computeGst, formatGstBreakdown } from './gst.js';

export function formatBillLine(order) {
  if (!order) return '';
  const method = order.paymentMethod ? ` · ${order.paymentMethod}` : '';
  const tax = formatGstBreakdown(order);
  return `Table ${order.tableNumber}: ${tax} (${order.paymentStatus}${method}) — ${order.items
    .map((i) => `${i.qty}× ${i.name}`)
    .join(', ')}`;
}

export function summarizePayments(orders) {
  const today = (orders || []).filter(isToday);
  let billed = 0;
  let collected = 0;
  let unpaidTotal = 0;
  let unpaidCount = 0;
  let paidCount = 0;
  let partialCount = 0;
  const byMethod = { cash: 0, upi: 0, card: 0, credit: 0 };

  let foodSubtotal = 0;
  let cgstTotal = 0;
  let sgstTotal = 0;

  for (const order of today) {
    const total = Number(order.total) || 0;
    const paid = Number(order.paidAmount) || 0;
    billed += total;
    foodSubtotal += Number(order.subtotal) || 0;
    cgstTotal += Number(order.cgst) || 0;
    sgstTotal += Number(order.sgst) || 0;

    if (order.paymentStatus === 'paid') {
      paidCount += 1;
      collected += paid || total;
      if (order.paymentMethod && byMethod[order.paymentMethod] != null) {
        byMethod[order.paymentMethod] += paid || total;
      }
    } else if (order.paymentStatus === 'partial') {
      partialCount += 1;
      collected += paid;
      unpaidTotal += Math.max(0, total - paid);
      unpaidCount += 1;
      if (order.paymentMethod && byMethod[order.paymentMethod] != null) {
        byMethod[order.paymentMethod] += paid;
      }
    } else {
      unpaidCount += 1;
      unpaidTotal += total;
    }
  }

  return {
    orderCount: today.length,
    billed,
    foodSubtotal,
    cgstTotal,
    sgstTotal,
    collected,
    unpaidTotal,
    unpaidCount,
    paidCount,
    partialCount,
    byMethod,
    unpaidOrders: today.filter((o) => o.paymentStatus !== 'paid'),
    paidOrders: today.filter((o) => o.paymentStatus === 'paid'),
  };
}

export async function listBillsToday() {
  const orders = await listOrders();
  return {
    orders: orders.filter(isToday),
    summary: summarizePayments(orders),
  };
}
