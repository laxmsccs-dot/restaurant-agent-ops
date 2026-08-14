/**
 * Local API — Menu (Day 2) + Order parse (Day 3) + Orchestrator route (Day 4).
 * Keeps LLM keys off the browser. Order *writes* happen in the client via orderService.
 *
 * Run: npm run server  (or npm run dev:all)
 */

import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { parseOrderMessage } from './orderParse.js';
import { parsePaymentMessage } from './paymentParse.js';
import { parseStockMessage } from './stockParse.js';
import { decideRoute } from './routeDecide.js';
import { answerInsightsFromRules } from './insightsRules.js';
import { normalizeFoodText } from './foodText.js';

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
  });
});

app.post('/api/orchestrator', (req, res) => {
  try {
    const message = String(req.body?.message || '').trim();
    if (!message) {
      return res.status(400).json({ error: 'message is required' });
    }
    const decision = decideRoute(message);
    return res.json({
      route: decision.route,
      reason: decision.reason,
      mode: 'rules',
    });
  } catch (error) {
    console.error('orchestrator error:', error);
    res.status(500).json({ error: error.message || 'Orchestrator failed' });
  }
});

app.post('/api/insights-agent', (req, res) => {
  try {
    const message = String(req.body?.message || '').trim();
    const summary = req.body?.summary || {
      orderCount: 0,
      itemCount: 0,
      revenue: 0,
      topDish: null,
      ranked: [],
      byStatus: { new: 0, preparing: 0, ready: 0, served: 0 },
    };
    return res.json({
      reply: answerInsightsFromRules(message, summary),
      mode: 'rules',
    });
  } catch (error) {
    console.error('insights-agent error:', error);
    res.status(500).json({ error: error.message || 'Insights agent failed' });
  }
});

app.post('/api/stock-agent', (req, res) => {
  try {
    const message = String(req.body?.message || '').trim();
    const items = Array.isArray(req.body?.items) ? req.body.items : [];
    if (!message) {
      return res.status(400).json({ error: 'message is required' });
    }
    const parsed = parseStockMessage(message, items);
    return res.json({
      reply: parsed.reply,
      action: parsed.action,
      itemName: parsed.itemName,
      qty: parsed.qty,
      unitHint: parsed.unitHint,
      mode: 'rules',
      note: parsed.action
        ? 'Stock Agent parsed the request. Client will update inventory.'
        : undefined,
    });
  } catch (error) {
    console.error('stock-agent error:', error);
    res.status(500).json({ error: error.message || 'Stock agent failed' });
  }
});

app.post('/api/payment-agent', (req, res) => {
  try {
    const message = String(req.body?.message || '').trim();
    if (!message) {
      return res.status(400).json({ error: 'message is required' });
    }
    const parsed = parsePaymentMessage(message);
    return res.json({
      reply: parsed.reply,
      action: parsed.action,
      tableNumber: parsed.tableNumber,
      method: parsed.method,
      paidAmount: parsed.paidAmount,
      mode: 'rules',
      note: parsed.action
        ? 'Payment Agent parsed the request. Client will update the order bill.'
        : undefined,
    });
  } catch (error) {
    console.error('payment-agent error:', error);
    res.status(500).json({ error: error.message || 'Payment agent failed' });
  }
});

app.post('/api/order-agent', (req, res) => {
  try {
    const message = String(req.body?.message || '').trim();
    const dishes = Array.isArray(req.body?.dishes) ? req.body.dishes : [];

    if (!message) {
      return res.status(400).json({ error: 'message is required' });
    }

    const parsed = parseOrderMessage(message, dishes);
    return res.json({
      reply: parsed.reply,
      order: parsed.order,
      action: parsed.action,
      tableNumber: parsed.tableNumber,
      items: parsed.items,
      mode: 'rules',
      note: parsed.action
        ? 'Order Agent parsed the request. Client will write to Firestore.'
        : undefined,
    });
  } catch (error) {
    console.error('order-agent error:', error);
    res.status(500).json({ error: error.message || 'Order agent failed' });
  }
});

app.post('/api/menu-agent', async (req, res) => {
  try {
    const message = String(req.body?.message || '').trim();
    const dishes = Array.isArray(req.body?.dishes) ? req.body.dishes : [];

    if (!message) {
      return res.status(400).json({ error: 'message is required' });
    }

    if (process.env.GEMINI_API_KEY?.trim()) {
      try {
        const reply = await askGemini(message, dishes);
        return res.json({ reply, mode: 'gemini' });
      } catch (geminiError) {
        console.error('Gemini failed, falling back to rules:', geminiError.message);
        return res.json({
          reply: answerFromRules(message, dishes),
          mode: 'rules-fallback',
          note: `Gemini error: ${geminiError.message}. Showing rules answer instead.`,
        });
      }
    }

    return res.json({
      reply: answerFromRules(message, dishes),
      mode: 'rules',
      note: 'Answering with menu rules (Gemini off). Your Firestore dishes are still used.',
    });
  } catch (error) {
    console.error('menu-agent error:', error);
    res.status(500).json({ error: error.message || 'Menu agent failed' });
  }
});

async function askGemini(message, dishes) {
  const menuText = dishes.length
    ? dishes
        .map(
          (d) =>
            `- ${d.name} | ₹${d.price} | ${d.category} | ${
              d.vegetarian ? 'veg' : 'non-veg'
            } | ${d.available ? 'available' : 'unavailable'} | ${d.description || ''}`,
        )
        .join('\n')
    : '(menu is empty)';

  const prompt = `You are the Menu Agent for a restaurant staff app.
Answer ONLY using this menu. Be concise (2–4 sentences). If unknown, say so.

MENU:
${menuText}

STAFF QUESTION:
${message}`;

  const url =
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent' +
    `?key=${process.env.GEMINI_API_KEY}`;

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Gemini error ${response.status}: ${body.slice(0, 200)}`);
  }

  const data = await response.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error('Empty Gemini response');
  return text.trim();
}

function answerFromRules(message, dishes) {
  const q = normalizeFoodText(message);
  const available = dishes.filter((d) => d.available);
  const byName = dishes.find((d) => q.includes(normalizeFoodText(d.name)));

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

  return `I can answer vegetarian, non-veg, availability, and prices. Current menu: ${
    available.map((d) => d.name).join(', ') || 'none available'
  }.`;
}

app.listen(PORT, () => {
  console.log(
    `Agent API on http://localhost:${PORT} (menu + order + payment + stock + insights + orchestrator)`,
  );
  console.log(
    process.env.GEMINI_API_KEY?.trim()
      ? 'Gemini: configured'
      : 'Gemini: not set — using rule-based answers',
  );
});
