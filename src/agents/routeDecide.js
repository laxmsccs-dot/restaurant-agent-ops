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
      'Not sure — try “how much is Chicken Biryani?”, “Table 4: 2 Masala Dosa”, or “what sold most today?”',
  };
}
