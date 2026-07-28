/**
 * Order Agent — create / add items / cancel items on table orders.
 */

import { listDishes } from '../services/menuService.js';
import {
  createOrder,
  addItemsToOrder,
  removeItemFromOrder,
  getOpenOrderForTable,
} from '../services/orderService.js';
import { AGENT_NAMES } from './names.js';
import { parseOrderMessage } from './orderParse.js';

export { parseOrderMessage };

async function applyParsed(parsed) {
  if (parsed.action === 'create' && parsed.order) {
    const saved = await createOrder(parsed.order);
    return {
      reply: `${parsed.reply} Saved as order #${saved.id.slice(0, 6)}… (status: ${saved.status}).`,
      wrote: true,
      orderId: saved.id,
    };
  }

  if (parsed.action === 'add' || parsed.action === 'cancel') {
    const open = await getOpenOrderForTable(parsed.tableNumber);
    if (!open) {
      return {
        reply: `No editable order for Table ${parsed.tableNumber} (none, or already served).`,
        wrote: false,
      };
    }

    let updated = open;
    if (parsed.action === 'add') {
      updated = await addItemsToOrder(open.id, parsed.items);
    } else {
      // Cancel removes the whole dish line from the order
      for (const item of parsed.items) {
        updated = await removeItemFromOrder(open.id, item.name);
      }
    }

    return {
      reply: `${parsed.reply} Order now: ${updated.items
        .map((i) => `${i.qty}× ${i.name}`)
        .join(', ')} (₹${updated.total}).`,
      wrote: true,
      orderId: updated.id,
    };
  }

  return { reply: parsed.reply, wrote: false };
}

export async function runOrderAgent(message) {
  const dishes = await listDishes();
  const text = (message || '').trim();

  if (!text) {
    return {
      agent: AGENT_NAMES.ORDER,
      reply:
        'Try: “Table 4: 2 Masala Dosa”, “Table 6 add 1 Tea”, or “Table 6 cancel Biryani”.',
    };
  }

  try {
    const res = await fetch('/api/order-agent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: text, dishes }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || `Server error ${res.status}`);
    }

    const data = await res.json();
    const applied = await applyParsed(data);
    return {
      agent: AGENT_NAMES.ORDER,
      reply: applied.reply,
      mode: data.mode,
      note: data.note,
      wrote: applied.wrote,
      orderId: applied.orderId,
    };
  } catch (error) {
    const parsed = parseOrderMessage(text, dishes);
    try {
      const applied = await applyParsed(parsed);
      return {
        agent: AGENT_NAMES.ORDER,
        reply: applied.reply,
        mode: 'client-fallback',
        wrote: applied.wrote,
        orderId: applied.orderId,
        note: error.message,
      };
    } catch (applyErr) {
      return {
        agent: AGENT_NAMES.ORDER,
        reply: applyErr.message || parsed.reply,
        mode: 'client-fallback',
        wrote: false,
        note: error.message,
      };
    }
  }
}
