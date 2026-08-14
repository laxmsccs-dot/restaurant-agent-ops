/**
 * Grocery / stock inventory — purchase (in), use/waste (out), low-stock alerts.
 * Storage: Firestore when configured, else localStorage.
 */

import {
  collection,
  doc,
  getDocs,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../config/firebase.js';

const COLLECTION = 'stock';
const LOCAL_KEY = 'rao_stock_items';
const MOVES_COLLECTION = 'stockMovements';
const LOCAL_MOVES_KEY = 'rao_stock_moves';

const UNITS = ['kg', 'L', 'pcs', 'g', 'ml', 'pack'];

export const MOVEMENT_TYPES = ['purchase', 'use', 'waste', 'opening', 'correction'];

/** Reasons that are not a dish, used when stock leaves the store. */
export const WASTE_PURPOSE = 'Waste / spoilage';
export const OTHER_PURPOSE = 'Other';

const seedItems = [
  {
    id: 'seed-rice',
    name: 'Rice',
    unit: 'kg',
    qtyOnHand: 25,
    reorderLevel: 10,
    lastCost: 60,
    category: 'Grains',
  },
  {
    id: 'seed-cooking-oil',
    name: 'Cooking Oil',
    unit: 'L',
    qtyOnHand: 8,
    reorderLevel: 3,
    lastCost: 140,
    category: 'Oils',
  },
  {
    id: 'seed-tea',
    name: 'Tea Dust',
    unit: 'kg',
    qtyOnHand: 2,
    reorderLevel: 1,
    lastCost: 450,
    category: 'Beverages',
  },
  {
    id: 'seed-onion',
    name: 'Onion',
    unit: 'kg',
    qtyOnHand: 12,
    reorderLevel: 5,
    lastCost: 40,
    category: 'Vegetables',
  },
  {
    id: 'seed-tomato',
    name: 'Tomato',
    unit: 'kg',
    qtyOnHand: 6,
    reorderLevel: 4,
    lastCost: 35,
    category: 'Vegetables',
  },
  {
    id: 'seed-chicken',
    name: 'Chicken (raw)',
    unit: 'kg',
    qtyOnHand: 5,
    reorderLevel: 3,
    lastCost: 220,
    category: 'Meat',
  },
];

let seedInFlight = null;

function readLocal() {
  const raw = localStorage.getItem(LOCAL_KEY);
  if (!raw) {
    const seeded = seedItems.map((item) => ({
      ...normalizeItem(item.id, item),
      createdAt: new Date().toISOString(),
    }));
    localStorage.setItem(LOCAL_KEY, JSON.stringify(seeded));
    return seeded;
  }
  return JSON.parse(raw);
}

function writeLocal(items) {
  localStorage.setItem(LOCAL_KEY, JSON.stringify(items));
}

function readLocalMoves() {
  const raw = localStorage.getItem(LOCAL_MOVES_KEY);
  if (!raw) return [];
  return JSON.parse(raw);
}

function writeLocalMoves(moves) {
  localStorage.setItem(LOCAL_MOVES_KEY, JSON.stringify(moves));
}

function roundQty(n) {
  return Math.round((Number(n) || 0) * 1000) / 1000;
}

function normalizeItem(id, data) {
  const unit = UNITS.includes(data.unit) ? data.unit : 'kg';
  const qtyOnHand = roundQty(data.qtyOnHand);
  const reorderLevel = roundQty(data.reorderLevel);
  return {
    id,
    name: data.name ?? '',
    unit,
    qtyOnHand,
    reorderLevel,
    lastCost: Number(data.lastCost) || 0,
    category: data.category ?? 'General',
    lowStock: qtyOnHand <= reorderLevel,
    createdAt: data.createdAt ?? null,
  };
}

function normalizeMovement(id, data) {
  const qty = roundQty(data.qty);
  const type = MOVEMENT_TYPES.includes(data.type) ? data.type : 'correction';
  const fallbackDirection = type === 'use' || type === 'waste' ? -1 : 1;
  return {
    id,
    itemId: data.itemId ?? '',
    itemName: data.itemName ?? '',
    unit: UNITS.includes(data.unit) ? data.unit : 'kg',
    type,
    qty: Math.abs(qty),
    /** -1 for stock going out, +1 for stock coming in */
    direction: Number(data.direction) === -1 ? -1 : Number(data.direction) === 1 ? 1 : fallbackDirection,
    /** Dish the stock went into, or a waste/other reason */
    purpose: data.purpose ?? '',
    qtyAfter: roundQty(data.qtyAfter),
    /** 'ui' when a person used the form, 'agent' when the Stock Agent wrote it */
    source: data.source ?? 'ui',
    note: data.note ?? '',
    at: data.at ?? new Date().toISOString(),
  };
}

/** Append-only ledger row so each item keeps its purchase / usage history. */
async function logMovement(entry) {
  const payload = {
    itemId: entry.itemId,
    itemName: entry.itemName,
    unit: entry.unit,
    type: entry.type,
    qty: Math.abs(roundQty(entry.qty)),
    direction:
      entry.direction === -1 || entry.type === 'use' || entry.type === 'waste' ? -1 : 1,
    purpose: String(entry.purpose || '').trim(),
    qtyAfter: roundQty(entry.qtyAfter),
    source: entry.source || 'ui',
    note: String(entry.note || '').trim(),
    at: new Date().toISOString(),
  };

  if (!isFirebaseConfigured) {
    const moves = readLocalMoves();
    moves.push(normalizeMovement(`local-move-${Date.now()}-${moves.length}`, payload));
    writeLocalMoves(moves);
    return;
  }

  try {
    await addDoc(collection(db, MOVES_COLLECTION), payload);
  } catch (error) {
    // History is secondary — never block the stock update itself
    console.error('stock movement log failed:', error);
  }
}

export async function listStockMovements(itemId) {
  let moves;
  if (!isFirebaseConfigured) {
    moves = readLocalMoves().map((m) => normalizeMovement(m.id, m));
  } else {
    const snap = await getDocs(collection(db, MOVES_COLLECTION));
    moves = snap.docs.map((d) => normalizeMovement(d.id, d.data()));
  }
  const filtered = itemId ? moves.filter((m) => m.itemId === itemId) : moves;
  return filtered.sort((a, b) => String(b.at).localeCompare(String(a.at)));
}

/**
 * Totals + per-day rows, e.g. "3 kg chicken bought and 2 kg used on the same date".
 * Opening stock counts as stock in (it is quantity you already have), while
 * corrections stay separate so manual edits never inflate purchase figures.
 */
export function summarizeMovements(moves) {
  const list = moves || [];
  let opening = 0;
  let purchased = 0;
  let used = 0;
  let wasted = 0;
  let corrected = 0;
  const byDate = new Map();
  const byPurpose = new Map();

  for (const move of list) {
    const day = String(move.at).slice(0, 10);
    const row =
      byDate.get(day) || {
        date: day,
        stockIn: 0,
        used: 0,
        wasted: 0,
        corrected: 0,
        count: 0,
      };
    const signed = move.qty * (move.direction === -1 ? -1 : 1);

    if (move.type === 'use' || move.type === 'waste') {
      const label = move.purpose || (move.type === 'waste' ? WASTE_PURPOSE : OTHER_PURPOSE);
      const bucket =
        byPurpose.get(label) || { purpose: label, qty: 0, count: 0, waste: move.type === 'waste' };
      bucket.qty += move.qty;
      bucket.count += 1;
      byPurpose.set(label, bucket);
    }

    if (move.type === 'waste') {
      wasted += move.qty;
      row.wasted += move.qty;
    } else if (move.type === 'use') {
      used += move.qty;
      row.used += move.qty;
    } else if (move.type === 'purchase') {
      purchased += move.qty;
      row.stockIn += move.qty;
    } else if (move.type === 'opening') {
      opening += move.qty;
      row.stockIn += move.qty;
    } else {
      corrected += signed;
      row.corrected += signed;
    }
    row.count += 1;
    byDate.set(day, row);
  }

  return {
    moveCount: list.length,
    opening: roundQty(opening),
    purchased: roundQty(purchased),
    /** opening balance + purchases */
    stockIn: roundQty(opening + purchased),
    used: roundQty(used),
    wasted: roundQty(wasted),
    /** used + wasted — everything that left the store */
    stockOut: roundQty(used + wasted),
    /** net effect of manual quantity edits */
    corrected: roundQty(corrected),
    byDate: [...byDate.values()]
      .map((row) => ({
        ...row,
        stockIn: roundQty(row.stockIn),
        used: roundQty(row.used),
        wasted: roundQty(row.wasted),
        corrected: roundQty(row.corrected),
      }))
      .sort((a, b) => b.date.localeCompare(a.date)),
    byPurpose: [...byPurpose.values()]
      .map((row) => ({ ...row, qty: roundQty(row.qty) }))
      .sort((a, b) => b.qty - a.qty),
  };
}

export function getStockStorageMode() {
  return isFirebaseConfigured ? 'firestore' : 'local';
}

export { UNITS as STOCK_UNITS };

export async function listStockItems() {
  if (!isFirebaseConfigured) {
    return readLocal().sort((a, b) => a.name.localeCompare(b.name));
  }
  const snap = await getDocs(collection(db, COLLECTION));
  return snap.docs
    .map((d) => normalizeItem(d.id, d.data()))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function seedStockIfEmpty() {
  if (!isFirebaseConfigured) {
    readLocal();
    return;
  }
  if (seedInFlight) return seedInFlight;
  seedInFlight = (async () => {
    const snap = await getDocs(collection(db, COLLECTION));
    if (!snap.empty) return;
    await Promise.all(
      seedItems.map((item) =>
        setDoc(doc(db, COLLECTION, item.id), {
          name: item.name,
          unit: item.unit,
          qtyOnHand: item.qtyOnHand,
          reorderLevel: item.reorderLevel,
          lastCost: item.lastCost,
          category: item.category,
          createdAt: serverTimestamp(),
        }),
      ),
    );
  })().finally(() => {
    seedInFlight = null;
  });
  return seedInFlight;
}

export async function addStockItem(input) {
  const payload = {
    name: String(input.name || '').trim(),
    unit: UNITS.includes(input.unit) ? input.unit : 'kg',
    qtyOnHand: roundQty(input.qtyOnHand),
    reorderLevel: roundQty(input.reorderLevel ?? 0),
    lastCost: Number(input.lastCost) || 0,
    category: String(input.category || 'General').trim() || 'General',
  };
  if (!payload.name) throw new Error('Item name is required');

  let created;
  if (!isFirebaseConfigured) {
    created = normalizeItem(`local-${Date.now()}`, {
      ...payload,
      createdAt: new Date().toISOString(),
    });
    const list = readLocal();
    list.push(created);
    writeLocal(list);
  } else {
    const ref = await addDoc(collection(db, COLLECTION), {
      ...payload,
      createdAt: serverTimestamp(),
    });
    created = normalizeItem(ref.id, payload);
  }

  if (created.qtyOnHand > 0) {
    await logMovement({
      itemId: created.id,
      itemName: created.name,
      unit: created.unit,
      type: 'opening',
      qty: created.qtyOnHand,
      qtyAfter: created.qtyOnHand,
      source: 'ui',
      note: 'Opening balance',
    });
  }

  return created;
}

export async function updateStockItem(id, input) {
  const payload = {
    name: String(input.name || '').trim(),
    unit: UNITS.includes(input.unit) ? input.unit : 'kg',
    qtyOnHand: roundQty(input.qtyOnHand),
    reorderLevel: roundQty(input.reorderLevel ?? 0),
    lastCost: Number(input.lastCost) || 0,
    category: String(input.category || 'General').trim() || 'General',
  };
  if (!payload.name) throw new Error('Item name is required');

  const before = (await listStockItems()).find((i) => i.id === id);
  if (!before) throw new Error('Stock item not found');

  let updated;
  if (!isFirebaseConfigured) {
    const list = readLocal();
    const idx = list.findIndex((i) => i.id === id);
    if (idx < 0) throw new Error('Stock item not found');
    list[idx] = normalizeItem(id, { ...list[idx], ...payload });
    writeLocal(list);
    updated = list[idx];
  } else {
    await updateDoc(doc(db, COLLECTION, id), payload);
    updated = normalizeItem(id, payload);
  }

  // An edit that changes the quantity is a manual correction — keep it in history
  const delta = roundQty(updated.qtyOnHand - before.qtyOnHand);
  if (delta) {
    await logMovement({
      itemId: id,
      itemName: updated.name,
      unit: updated.unit,
      type: 'correction',
      qty: Math.abs(delta),
      direction: delta > 0 ? 1 : -1,
      qtyAfter: updated.qtyOnHand,
      source: 'ui',
      note: `Edited quantity ${before.qtyOnHand} → ${updated.qtyOnHand} ${updated.unit}`,
    });
  }

  return updated;
}

export async function removeStockItem(id) {
  if (!isFirebaseConfigured) {
    writeLocal(readLocal().filter((i) => i.id !== id));
    writeLocalMoves(readLocalMoves().filter((m) => m.itemId !== id));
    return;
  }
  await deleteDoc(doc(db, COLLECTION, id));
}

/**
 * Adjust quantity: positive = purchase/stock-in, negative = use/waste/stock-out.
 * Every call appends a movement row so each item keeps its history.
 * @param {{ delta: number, lastCost?: number, source?: string, note?: string,
 *   purpose?: string, waste?: boolean }} input
 */
export async function adjustStock(id, input) {
  const delta = roundQty(input.delta);
  if (!delta) throw new Error('Quantity change cannot be zero');

  const items = await listStockItems();
  const item = items.find((i) => i.id === id);
  if (!item) throw new Error('Stock item not found');

  const nextQty = roundQty(item.qtyOnHand + delta);
  if (nextQty < 0) {
    throw new Error(
      `Not enough ${item.name}: have ${item.qtyOnHand} ${item.unit}, tried to remove ${Math.abs(delta)}`,
    );
  }

  const patch = {
    qtyOnHand: nextQty,
  };
  if (delta > 0 && input.lastCost != null && input.lastCost !== '') {
    patch.lastCost = Number(input.lastCost) || item.lastCost;
  }

  let updated;
  if (!isFirebaseConfigured) {
    const list = readLocal();
    const idx = list.findIndex((i) => i.id === id);
    list[idx] = normalizeItem(id, { ...list[idx], ...patch });
    writeLocal(list);
    updated = list[idx];
  } else {
    await updateDoc(doc(db, COLLECTION, id), patch);
    updated = normalizeItem(id, { ...item, ...patch });
  }

  const outType = input.waste ? 'waste' : 'use';
  await logMovement({
    itemId: id,
    itemName: item.name,
    unit: item.unit,
    type: delta > 0 ? 'purchase' : outType,
    qty: Math.abs(delta),
    qtyAfter: nextQty,
    purpose:
      delta > 0 ? '' : input.purpose || (input.waste ? WASTE_PURPOSE : OTHER_PURPOSE),
    source: input.source || 'ui',
    note: input.note,
  });

  return updated;
}

export function getLowStockItems(items) {
  return (items || []).filter((i) => i.qtyOnHand <= i.reorderLevel);
}

export function findStockItemByName(items, name) {
  const q = String(name || '')
    .trim()
    .toLowerCase();
  if (!q) return null;
  return (
    items.find((i) => i.name.toLowerCase() === q) ||
    items.find((i) => i.name.toLowerCase().includes(q) || q.includes(i.name.toLowerCase())) ||
    null
  );
}

export function summarizeStock(items) {
  const list = items || [];
  const low = getLowStockItems(list);
  const value = list.reduce(
    (sum, i) => sum + (Number(i.qtyOnHand) || 0) * (Number(i.lastCost) || 0),
    0,
  );
  return {
    itemCount: list.length,
    lowCount: low.length,
    lowItems: low,
    estimatedValue: Math.round(value * 100) / 100,
  };
}
