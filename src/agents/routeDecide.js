/**
 * Decide which specialist should handle a staff message.
 * Day 4 lesson: routing beats one giant prompt.
 */

import { normalizeFoodText } from './foodText.js';

export function decideRoute(message) {
  const q = normalizeFoodText(message);

  if (!q) {
    return {
      route: 'clarify',
      reason: 'Empty message',
    };
  }

  // Stock / groceries before menu “available” / price questions
  if (
    /\b(stock|grocery|groceries|inventory|purchase|purchased|bought|restock|stock\s*in|stock\s*out|reorder|low stock|running low)\b/.test(
      q,
    ) ||
    /\b(used|use|waste|wasted)\s+\d+/.test(q) ||
    /\bhow much\b.+\b(left|remaining)\b/.test(q)
  ) {
    return {
      route: 'stock',
      reason: 'Grocery / inventory language — Stock Agent',
    };
  }

  // Payment / bill before generic "table N" → order
  if (
    /\b(unpaid bills?|open bills?|pending (bills?|payments?)|show unpaid|collected|collections?|payments? today)\b/.test(
      q,
    ) ||
    (/table\s*\d+/.test(q) &&
      /\b(paid|pay|payment|bill|unpaid|collect|settled|received|balance|cash|upi|card|credit|how much|amount|total)\b/.test(
        q,
      ))
  ) {
    return {
      route: 'payment',
      reason: 'Bill / payment language — Payment Agent (track paid, no gateway)',
    };
  }

  // Strong order: "table N: ..."
  if (/table\s*\d+/.test(q)) {
    return {
      route: 'order',
      reason: 'Mentions a table number — Order Agent creates/writes orders',
    };
  }

  if (/\b(order|place order|create order)\b/.test(q)) {
    return {
      route: 'order',
      reason: 'Sounds like placing an order — Order Agent',
    };
  }

  if (
    /\b(sold most|top seller|popular|revenue|sales today|how (are|is) (we|sales)|insights|best.?sell)\b/.test(
      q,
    )
  ) {
    return {
      route: 'insights',
      reason: 'Sales / “what sold” question — Insights Agent',
    };
  }

  if (
    /\b(vegetarian|veggie|\bveg\b|non-?veg|available|price|cost|how much|menu|recommend|suggest|what('s| is)|diet)\b/.test(
      q,
    )
  ) {
    return {
      route: 'menu',
      reason: 'Question about menu / diet / price / availability — Menu Agent',
    };
  }

  // Bare dish name e.g. "Chicken Biryani" / "Chicken Briyani" → Menu Agent
  if (
    /\b(dosa|biryani|paneer|coffee|naan|idli|chicken|masala|butter|filter)\b/.test(q)
  ) {
    return {
      route: 'menu',
      reason: 'Looks like a dish / menu item — Menu Agent',
    };
  }

  return {
    route: 'clarify',
    reason:
      'Not sure — try menu, “Table 4: 2 Masala Dosa”, “Table 6 paid by UPI”, “purchased 10 kg rice”, or “what sold most today?”',
  };
}
