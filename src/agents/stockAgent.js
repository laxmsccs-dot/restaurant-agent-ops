/**
 * Stock Agent — grocery purchase / use / low-stock (client writes via stockService).
 */

import {
  listStockItems,
  adjustStock,
  findStockItemByName,
  getLowStockItems,
  summarizeStock,
  seedStockIfEmpty,
} from '../services/stockService.js';
import { AGENT_NAMES } from './names.js';
import { parseStockMessage } from './stockParse.js';

export { parseStockMessage };

function formatItem(item) {
  const flag = item.lowStock ? ' ⚠ low' : '';
  return `${item.name}: ${item.qtyOnHand} ${item.unit}${flag}`;
}

async function applyParsed(parsed, items) {
  if (parsed.action === 'list_low') {
    const low = getLowStockItems(items);
    if (!low.length) return { reply: 'No items are at or below reorder level.', wrote: false };
    return {
      reply: `Low stock (${low.length}): ${low.map(formatItem).join('; ')}.`,
      wrote: false,
    };
  }

  if (parsed.action === 'list_all') {
    const s = summarizeStock(items);
    if (!items.length) return { reply: 'Stock list is empty. Add groceries on the Stock page.', wrote: false };
    return {
      reply: `${s.itemCount} items · ~₹${s.estimatedValue} value · ${s.lowCount} low. ${items.map(formatItem).join('; ')}.`,
      wrote: false,
    };
  }

  if (parsed.action === 'check' && parsed.itemName) {
    const item = findStockItemByName(items, parsed.itemName);
    if (!item) {
      return { reply: `No stock item matching “${parsed.itemName}”.`, wrote: false };
    }
    return {
      reply: `${item.name}: ${item.qtyOnHand} ${item.unit} on hand (reorder at ${item.reorderLevel} ${item.unit})${item.lowStock ? ' — LOW STOCK' : ''}.`,
      wrote: false,
      itemId: item.id,
    };
  }

  if ((parsed.action === 'purchase' || parsed.action === 'use') && parsed.itemName && parsed.qty) {
    const item = findStockItemByName(items, parsed.itemName);
    if (!item) {
      return {
        reply: `No stock item matching “${parsed.itemName}”. Add it on the Stock page first.`,
        wrote: false,
      };
    }
    const delta = parsed.action === 'purchase' ? parsed.qty : -parsed.qty;
    const updated = await adjustStock(item.id, {
      delta,
      source: 'agent',
      waste: Boolean(parsed.waste),
      purpose: parsed.purpose,
    });
    const verb =
      parsed.action === 'purchase' ? 'Purchased' : parsed.waste ? 'Wasted' : 'Used';
    const forPart = parsed.purpose ? ` for ${parsed.purpose}` : '';
    return {
      reply: `${verb} ${parsed.qty} ${item.unit} ${item.name}${forPart}. Now ${updated.qtyOnHand} ${updated.unit} on hand${updated.lowStock ? ' — LOW STOCK' : ''}.`,
      wrote: true,
      itemId: updated.id,
    };
  }

  return { reply: parsed.reply, wrote: false };
}

export async function runStockAgent(message) {
  const text = (message || '').trim();
  if (!text) {
    return {
      agent: AGENT_NAMES.STOCK,
      reply: 'Try: “purchased 10 kg rice”, “used 2 kg onion”, or “show low stock”.',
    };
  }

  await seedStockIfEmpty();
  let items = await listStockItems();

  try {
    const res = await fetch('/api/stock-agent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: text,
        items: items.map((i) => ({ id: i.id, name: i.name, unit: i.unit })),
      }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || `Server error ${res.status}`);
    }

    const data = await res.json();
    const applied = await applyParsed(data, items);
    return {
      agent: AGENT_NAMES.STOCK,
      reply: applied.reply,
      mode: data.mode,
      note: data.note,
      wrote: applied.wrote,
      itemId: applied.itemId,
    };
  } catch (error) {
    const parsed = parseStockMessage(text, items);
    try {
      const applied = await applyParsed(parsed, items);
      return {
        agent: AGENT_NAMES.STOCK,
        reply: applied.reply,
        mode: 'client-fallback',
        wrote: applied.wrote,
        itemId: applied.itemId,
        note: error.message,
      };
    } catch (applyErr) {
      return {
        agent: AGENT_NAMES.STOCK,
        reply: applyErr.message || parsed.reply,
        mode: 'client-fallback',
        wrote: false,
        note: error.message,
      };
    }
  }
}
