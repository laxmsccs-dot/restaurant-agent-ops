export function answerInsightsFromRules(message, summary) {
  const q = (message || '').toLowerCase();
  const s = summary || {
    orderCount: 0,
    itemCount: 0,
    revenue: 0,
    topDish: null,
    byStatus: { new: 0, preparing: 0, ready: 0, served: 0 },
  };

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
    const b = s.byStatus || {};
    return `Today by status — new: ${b.new || 0}, preparing: ${b.preparing || 0}, ready: ${b.ready || 0}, served: ${b.served || 0}.`;
  }

  const top = s.topDish
    ? `Top dish: ${s.topDish.name} (${s.topDish.qty}×).`
    : 'No top dish yet.';
  return `Today: ${s.orderCount} orders, ₹${s.revenue} revenue. ${top}`;
}
