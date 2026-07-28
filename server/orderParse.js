/**
 * Parse staff order messages against the menu.
 * Actions: create | add | cancel
 *
 * Examples:
 * - Table 4: 2 Masala Dosa
 * - Table 6 add 1 Tea
 * - Table 6 cancel Chicken Biryani
 */

import { normalizeFoodText, dishNameMatches } from './foodText.js';

function extractItems(itemPart, dishes) {
  const lower = normalizeFoodText(itemPart);
  const available = (dishes || []).filter((d) => d.available !== false);
  const sorted = [...available].sort(
    (a, b) => normalizeFoodText(b.name).length - normalizeFoodText(a.name).length,
  );

  const items = [];
  let remaining = lower;

  for (const dish of sorted) {
    const name = normalizeFoodText(dish.name);
    if (!name || !dishNameMatches(remaining, dish.name)) continue;

    const idx = remaining.indexOf(name);
    let qty = 1;
    if (idx >= 0) {
      const before = remaining.slice(Math.max(0, idx - 4), idx);
      const qtyMatch = before.match(/(\d+)\s*$/);
      if (qtyMatch) qty = Number(qtyMatch[1]);
      remaining = `${remaining.slice(0, idx)} ${remaining.slice(idx + name.length)}`;
    } else {
      const words = name.split(' ');
      for (const w of words) remaining = remaining.replace(new RegExp(`\\b${w}\\b`), ' ');
      const leadingQty = lower.match(new RegExp(`(\\d+)\\s+(?:\\w+\\s+)*${words[0]}`));
      if (leadingQty) qty = Number(leadingQty[1]);
    }
    remaining = remaining.replace(/\s+/g, ' ').trim();
    items.push({ name: dish.name, qty, price: Number(dish.price) || 0 });
  }

  return items;
}

export function parseOrderMessage(message, dishes) {
  const q = String(message || '').trim();
  const tableMatch = q.match(/table\s*(\d+)/i);
  if (!tableMatch) {
    return {
      action: null,
      reply:
        'I need a table number. Examples: “Table 4: 2 Masala Dosa”, “Table 6 add 1 Tea”, “Table 6 cancel Biryani”.',
      order: null,
    };
  }

  const tableNumber = Number(tableMatch[1]);
  const lowerFull = normalizeFoodText(q);
  const isCancel = /\b(cancel|remove)\b/.test(lowerFull);
  const isAdd = /\b(add|extra|also)\b/.test(lowerFull) && !isCancel;

  const afterTable = q.slice(q.toLowerCase().indexOf(tableMatch[0]) + tableMatch[0].length);
  let itemPart = afterTable.replace(/^[\s:–—-]+/, '');
  itemPart = itemPart.replace(/^(add|extra|also|cancel|remove)\s+/i, '');

  const items = extractItems(itemPart, dishes);
  const availableNames =
    (dishes || [])
      .filter((d) => d.available !== false)
      .map((d) => d.name)
      .join(', ') || '(empty menu)';

  if (!items.length) {
    return {
      action: null,
      reply: `Table ${tableNumber}: I couldn’t match any menu dishes. Available: ${availableNames}.`,
      order: null,
    };
  }

  const summary = items.map((i) => `${i.qty}× ${i.name}`).join(', ');

  if (isCancel) {
    return {
      action: 'cancel',
      tableNumber,
      items,
      reply: `Cancelling from Table ${tableNumber}: ${summary}.`,
      order: null,
    };
  }

  if (isAdd) {
    return {
      action: 'add',
      tableNumber,
      items,
      reply: `Adding to Table ${tableNumber}: ${summary}.`,
      order: null,
    };
  }

  return {
    action: 'create',
    reply: `Creating order for Table ${tableNumber}: ${summary}.`,
    order: { tableNumber, items, note: 'Created by Order Agent' },
  };
}
