/**
 * Aggregate today's orders for Insights Agent / dashboard.
 */

function toDate(value) {
  if (!value) return null;
  if (typeof value === 'string') {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (typeof value.toDate === 'function') return value.toDate();
  if (typeof value.seconds === 'number') return new Date(value.seconds * 1000);
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

export function isToday(order) {
  const d = toDate(order.createdAt);
  if (!d) return true; // treat missing timestamp as today for learning demos
  return d >= startOfToday();
}

export function summarizeOrders(orders) {
  const today = (orders || []).filter(isToday);
  const byDish = new Map();
  let revenue = 0;
  let itemCount = 0;

  for (const order of today) {
    revenue += Number(order.total) || 0;
    for (const item of order.items || []) {
      const qty = Number(item.qty) || 1;
      const price = Number(item.price) || 0;
      itemCount += qty;
      const prev = byDish.get(item.name) || { name: item.name, qty: 0, revenue: 0 };
      prev.qty += qty;
      prev.revenue += qty * price;
      byDish.set(item.name, prev);
    }
  }

  const ranked = [...byDish.values()].sort((a, b) => b.qty - a.qty);
  const top = ranked[0] || null;

  const collected = today.reduce((sum, o) => {
    if (o.paymentStatus === 'paid') return sum + (Number(o.paidAmount) || Number(o.total) || 0);
    if (o.paymentStatus === 'partial') return sum + (Number(o.paidAmount) || 0);
    return sum;
  }, 0);
  const unpaidTotal = today.reduce((sum, o) => {
    if (o.paymentStatus === 'paid') return sum;
    const total = Number(o.total) || 0;
    const paid = Number(o.paidAmount) || 0;
    return sum + Math.max(0, total - paid);
  }, 0);

  return {
    orderCount: today.length,
    itemCount,
    revenue,
    collected,
    unpaidTotal,
    topDish: top,
    ranked,
    byStatus: {
      new: today.filter((o) => o.status === 'new').length,
      preparing: today.filter((o) => o.status === 'preparing').length,
      ready: today.filter((o) => o.status === 'ready').length,
      served: today.filter((o) => o.status === 'served').length,
    },
  };
}
