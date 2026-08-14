/**
 * Parse stock / grocery messages (keep in sync with server/stockParse.js).
 */

function extractQty(q) {
  const m = q.match(
    /(\d+(?:\.\d+)?)\s*(kg|kgs|kilo|kilos|l|ltr|litre|litres|liter|liters|pcs|pc|g|ml|pack|packs)?/,
  );
  if (!m) return { qty: null, unitHint: null };
  const qty = Number(m[1]);
  let unitHint = m[2] || null;
  if (unitHint) {
    unitHint = unitHint.toLowerCase();
    if (['kgs', 'kilo', 'kilos'].includes(unitHint)) unitHint = 'kg';
    if (['l', 'ltr', 'litre', 'litres', 'liter', 'liters'].includes(unitHint)) unitHint = 'L';
    if (['pc', 'pcs'].includes(unitHint)) unitHint = 'pcs';
    if (['pack', 'packs'].includes(unitHint)) unitHint = 'pack';
  }
  return { qty: Number.isFinite(qty) ? qty : null, unitHint };
}

function extractItemName(q, items) {
  const sorted = [...(items || [])].sort((a, b) => b.name.length - a.name.length);
  for (const item of sorted) {
    const name = item.name.toLowerCase();
    if (q.includes(name)) return item.name;
    // match first word e.g. "rice" in "Rice"
    const first = name.split(/\s+/)[0];
    if (first.length >= 3 && new RegExp(`\\b${first}\\b`).test(q)) return item.name;
  }

  // "purchased 10 kg of rice" / "used 2 kg onion"
  const m = q.match(
    /(?:purchased|purchase|bought|buy|stock\s*in|received|added|add|used|use|stock\s*out|waste|wasted|remove)\s+(?:\d+(?:\.\d+)?\s*(?:kg|kgs|l|ltr|litre|litres|pcs|g|ml|pack|packs)?\s+(?:of\s+)?)?(.+)$/,
  );
  if (m) {
    let name = m[1]
      .replace(/\b(kg|kgs|l|ltr|litre|litres|pcs|g|ml|pack|packs)\b/g, '')
      .replace(/\bat\s*₹?\s*\d+.*$/i, '')
      .trim();
    if (name) return name;
  }
  return null;
}

/** "used 3 kg chicken for chicken biryani" → { purpose: 'chicken biryani', waste: false } */
function extractPurpose(q) {
  if (/\b(waste|wasted|spoiled|spoilage|spillage|thrown)\b/.test(q)) {
    return { purpose: '', waste: true };
  }
  const m = q.match(/\bfor\s+(.+)$/);
  if (!m) return { purpose: '', waste: false };
  return { purpose: m[1].trim(), waste: false };
}

export function parseStockMessage(message, items = []) {
  const q = String(message || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');

  if (!q) {
    return {
      action: null,
      reply: 'Try: “purchased 10 kg rice”, “used 2 kg onion”, or “show low stock”.',
    };
  }

  if (/\b(low stock|reorder|running low|what('?s| is) low|show low)\b/.test(q)) {
    return { action: 'list_low', reply: 'Checking low stock…' };
  }

  if (/\b(stock summary|inventory summary|list stock|show stock|all groceries)\b/.test(q)) {
    return { action: 'list_all', reply: 'Listing stock…' };
  }

  const { purpose, waste } = extractPurpose(q);
  // Drop the "for <dish>" clause so a dish name never matches the grocery item
  const qItem = q.replace(/\bfor\s+.+$/, '').trim();
  const { qty, unitHint } = extractQty(qItem);
  const itemName = extractItemName(qItem, items);

  if (
    itemName &&
    qty != null &&
    /\b(purchased|purchase|bought|buy|stock\s*in|received|restock)\b/.test(q)
  ) {
    return {
      action: 'purchase',
      itemName,
      qty,
      unitHint,
      reply: `Recording purchase of ${qty}${unitHint ? ` ${unitHint}` : ''} ${itemName}…`,
    };
  }

  if (
    itemName &&
    qty != null &&
    /\b(used|use|stock\s*out|waste|wasted|consumed|remove)\b/.test(q)
  ) {
    return {
      action: 'use',
      itemName,
      qty,
      unitHint,
      purpose,
      waste,
      reply: `Recording ${waste ? 'waste' : 'usage'} of ${qty}${unitHint ? ` ${unitHint}` : ''} ${itemName}${purpose ? ` for ${purpose}` : ''}…`,
    };
  }

  if (itemName && /\b(how much|left|remaining|balance|qty|quantity|stock of)\b/.test(q)) {
    return {
      action: 'check',
      itemName,
      reply: `Checking stock for ${itemName}…`,
    };
  }

  if (itemName && qty != null && /\b(add|added)\b/.test(q)) {
    return {
      action: 'purchase',
      itemName,
      qty,
      unitHint,
      reply: `Recording stock-in of ${qty} ${itemName}…`,
    };
  }

  return {
    action: null,
    reply:
      'Try: “purchased 10 kg rice”, “used 2 L cooking oil”, “how much rice left?”, or “show low stock”.',
  };
}
