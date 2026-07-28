/**
 * Menu Agent — specialist that *reads* menu data and answers questions.
 *
 * Flow:
 * 1. Load dishes via menuService (business data)
 * 2. POST to /api/menu-agent with message + dishes
 * 3. Server uses GEMINI_API_KEY (never shipped to the browser) or rule-based fallback
 */

import { listDishes } from '../services/menuService.js';
import { AGENT_NAMES } from './names.js';
import { normalizeFoodText } from './foodText.js';

export async function runMenuAgent(message) {
  const dishes = await listDishes();
  const text = (message || '').trim();

  if (!text) {
    return {
      agent: AGENT_NAMES.MENU,
      reply: 'Ask me something about the menu — e.g. “what’s vegetarian?” or “is dosa available?”',
      dishesUsed: dishes.length,
    };
  }

  try {
    const res = await fetch('/api/menu-agent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: text, dishes }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || `Server error ${res.status}`);
    }

    const data = await res.json();
    return {
      agent: AGENT_NAMES.MENU,
      reply: data.reply,
      mode: data.mode,
      note: data.note,
      dishesUsed: dishes.length,
    };
  } catch (error) {
    // Offline / server not running — still answer from local dish data
    return {
      agent: AGENT_NAMES.MENU,
      reply: answerFromRules(text, dishes),
      mode: 'client-fallback',
      dishesUsed: dishes.length,
      note: error.message,
    };
  }
}

/** Simple rules so Day 2 works even without Gemini */
export function answerFromRules(message, dishes) {
  const q = normalizeFoodText(message);
  const available = dishes.filter((d) => d.available);
  const byName = dishes.find((d) => q.includes(normalizeFoodText(d.name)));

  // Exact / fuzzy dish name first (so "Chicken Briyani" ≠ “all chicken dishes”)
  if (byName && !/vegetarian|veggie|\bveg\b|non-?veg|available|price|cost|how much/.test(q)) {
    return `${byName.name} — ₹${byName.price}, ${byName.category}, ${
      byName.vegetarian ? 'vegetarian' : 'non-veg'
    }, ${byName.available ? 'available' : 'unavailable'}. ${byName.description || ''}`.trim();
  }

  if (/vegetarian|veg\b|veggie/.test(q)) {
    const veg = available.filter((d) => d.vegetarian);
    if (!veg.length) return 'No vegetarian dishes are available right now.';
    return `Vegetarian options: ${veg.map((d) => `${d.name} (₹${d.price})`).join(', ')}.`;
  }

  if (/non-?veg|\bmeat\b|\begg\b/.test(q)) {
    const nonVeg = available.filter((d) => !d.vegetarian);
    if (!nonVeg.length) return 'No non-vegetarian dishes are available right now.';
    return `Non-vegetarian options: ${nonVeg.map((d) => `${d.name} (₹${d.price})`).join(', ')}.`;
  }

  if (/available|in stock|sold out/.test(q)) {
    const names = available.map((d) => d.name);
    const unavailable = dishes.filter((d) => !d.available).map((d) => d.name);
    let reply = `Available now: ${names.length ? names.join(', ') : 'nothing'}.`;
    if (unavailable.length) reply += ` Unavailable: ${unavailable.join(', ')}.`;
    return reply;
  }

  if (/price|cost|how much/.test(q)) {
    if (byName) return `${byName.name} is ₹${byName.price}.`;
    return available.map((d) => `${d.name}: ₹${d.price}`).join(' · ') || 'Menu is empty.';
  }

  if (byName) {
    return `${byName.name} — ₹${byName.price}, ${byName.category}, ${
      byName.vegetarian ? 'vegetarian' : 'non-veg'
    }, ${byName.available ? 'available' : 'unavailable'}. ${byName.description || ''}`.trim();
  }

  if (!dishes.length) {
    return 'The menu is empty. Add a few dishes first, then ask again.';
  }

  return `I can answer vegetarian, non-veg, availability, and prices. Current menu: ${available
    .map((d) => d.name)
    .join(', ') || 'none available'}.`;
}
