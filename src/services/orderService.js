/**
 * Orders data access — pages and Order Agent call this.
 *
 * Status flow: new → preparing → ready → served
 * Storage: Firestore when configured, else localStorage.
 */

import {
  collection,
  doc,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  query,
  orderBy,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../config/firebase.js';
import { computeGst } from './gst.js';

const COLLECTION = 'orders';
const LOCAL_KEY = 'rao_orders';

export const ORDER_STATUSES = ['new', 'preparing', 'ready', 'served'];
export const PAYMENT_STATUSES = ['unpaid', 'paid', 'partial'];
export const PAYMENT_METHODS = ['cash', 'upi', 'card', 'credit'];

function readLocal() {
  const raw = localStorage.getItem(LOCAL_KEY);
  if (!raw) {
    localStorage.setItem(LOCAL_KEY, JSON.stringify([]));
    return [];
  }
  return JSON.parse(raw);
}

function writeLocal(orders) {
  localStorage.setItem(LOCAL_KEY, JSON.stringify(orders));
}

function normalizeOrder(id, data) {
  const items = Array.isArray(data.items) ? data.items : [];
  const foodSubtotal = items.reduce(
    (sum, item) => sum + (Number(item.price) || 0) * (Number(item.qty) || 1),
    0,
  );
  const tax = computeGst(foodSubtotal);
  const paymentStatus = PAYMENT_STATUSES.includes(data.paymentStatus)
    ? data.paymentStatus
    : 'unpaid';
  const paymentMethod = PAYMENT_METHODS.includes(data.paymentMethod)
    ? data.paymentMethod
    : '';
  const paidAmount =
    data.paidAmount != null && data.paidAmount !== ''
      ? Number(data.paidAmount) || 0
      : paymentStatus === 'paid'
        ? tax.total
        : 0;

  return {
    id,
    tableNumber: Number(data.tableNumber) || 0,
    items: items.map((item) => ({
      name: item.name ?? '',
      qty: Number(item.qty) || 1,
      price: Number(item.price) || 0,
    })),
    status: ORDER_STATUSES.includes(data.status) ? data.status : 'new',
    note: data.note ?? '',
    /** Food amount before GST */
    subtotal: tax.subtotal,
    cgst: tax.cgst,
    sgst: tax.sgst,
    gst: tax.gst,
    /** Payable total (food + CGST + SGST) */
    total: tax.total,
    paymentStatus,
    paymentMethod,
    paidAmount,
    paidAt: data.paidAt ?? null,
    paymentNote: data.paymentNote ?? '',
    createdAt: data.createdAt ?? null,
  };
}

export function getOrdersStorageMode() {
  return isFirebaseConfigured ? 'firestore' : 'local';
}

export async function listOrders() {
  if (!isFirebaseConfigured) {
    return readLocal().sort((a, b) => {
      const ta = a.createdAt || '';
      const tb = b.createdAt || '';
      return tb.localeCompare(ta);
    });
  }

  try {
    const snap = await getDocs(
      query(collection(db, COLLECTION), orderBy('createdAt', 'desc')),
    );
    return snap.docs.map((d) => normalizeOrder(d.id, d.data()));
  } catch {
    // Fallback if createdAt index missing — still list all
    const snap = await getDocs(collection(db, COLLECTION));
    return snap.docs
      .map((d) => normalizeOrder(d.id, d.data()))
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  }
}

export async function createOrder(input) {
  const tableNumber = Number(input.tableNumber);
  const items = (input.items || [])
    .map((item) => ({
      name: String(item.name || '').trim(),
      qty: Math.max(1, Number(item.qty) || 1),
      price: Number(item.price) || 0,
    }))
    .filter((item) => item.name);

  if (!tableNumber || tableNumber < 1) {
    throw new Error('Table number is required');
  }
  if (!items.length) {
    throw new Error('Add at least one item');
  }

  const payload = {
    tableNumber,
    items,
    status: 'new',
    note: String(input.note || '').trim(),
    paymentStatus: 'unpaid',
    paymentMethod: '',
    paidAmount: 0,
    paidAt: null,
    paymentNote: '',
  };

  if (!isFirebaseConfigured) {
    const order = normalizeOrder(`local-${Date.now()}`, {
      ...payload,
      createdAt: new Date().toISOString(),
    });
    const orders = readLocal();
    orders.unshift(order);
    writeLocal(orders);
    return order;
  }

  const ref = await addDoc(collection(db, COLLECTION), {
    ...payload,
    createdAt: serverTimestamp(),
  });
  return normalizeOrder(ref.id, payload);
}

export async function updateOrderStatus(id, status) {
  if (!ORDER_STATUSES.includes(status)) {
    throw new Error(`Invalid status: ${status}`);
  }

  if (!isFirebaseConfigured) {
    const orders = readLocal();
    const idx = orders.findIndex((o) => o.id === id);
    if (idx < 0) throw new Error('Order not found');
    orders[idx] = { ...orders[idx], status };
    writeLocal(orders);
    return orders[idx];
  }

  await updateDoc(doc(db, COLLECTION, id), { status });
  return { id, status };
}

function assertEditable(order) {
  if (!order) throw new Error('Order not found');
  if (order.status === 'served') {
    throw new Error('Cannot change items on a served order');
  }
}

function normalizeItems(items) {
  return (items || [])
    .map((item) => ({
      name: String(item.name || '').trim(),
      qty: Math.max(1, Number(item.qty) || 1),
      price: Number(item.price) || 0,
    }))
    .filter((item) => item.name);
}

async function saveItems(id, items) {
  const clean = normalizeItems(items);
  if (!clean.length) {
    throw new Error('Order must keep at least one item (or delete the whole order)');
  }

  if (!isFirebaseConfigured) {
    const orders = readLocal();
    const idx = orders.findIndex((o) => o.id === id);
    if (idx < 0) throw new Error('Order not found');
    assertEditable(orders[idx]);
    orders[idx] = normalizeOrder(id, { ...orders[idx], items: clean });
    writeLocal(orders);
    return orders[idx];
  }

  const existing = (await listOrders()).find((o) => o.id === id);
  assertEditable(existing);
  await updateDoc(doc(db, COLLECTION, id), { items: clean });
  return normalizeOrder(id, { ...existing, items: clean });
}

/** Add dishes to an existing order (merge qty if same name). */
export async function addItemsToOrder(id, newItems) {
  const orders = await listOrders();
  const order = orders.find((o) => o.id === id);
  assertEditable(order);

  const merged = [...order.items];
  for (const incoming of normalizeItems(newItems)) {
    const hit = merged.find((i) => i.name === incoming.name);
    if (hit) hit.qty += incoming.qty;
    else merged.push(incoming);
  }
  return saveItems(id, merged);
}

/**
 * Cancel / remove a dish from an order.
 * @param qty optional — remove that many; omit to remove the whole line
 */
export async function removeItemFromOrder(id, dishName, qty) {
  const orders = await listOrders();
  const order = orders.find((o) => o.id === id);
  assertEditable(order);

  const name = String(dishName || '').trim();
  const next = [];
  let found = false;

  for (const item of order.items) {
    if (item.name !== name) {
      next.push(item);
      continue;
    }
    found = true;
    if (qty == null || qty >= item.qty) {
      // drop the line entirely
      continue;
    }
    next.push({ ...item, qty: item.qty - Number(qty) });
  }

  if (!found) throw new Error(`“${name}” is not on this order`);
  return saveItems(id, next);
}

/** Prefer newest non-served order for a table (for add/cancel). */
export async function getOpenOrderForTable(tableNumber) {
  const table = Number(tableNumber);
  const orders = await listOrders();
  return (
    orders.find((o) => o.tableNumber === table && o.status !== 'served') || null
  );
}

export async function removeOrder(id) {
  if (!isFirebaseConfigured) {
    writeLocal(readLocal().filter((o) => o.id !== id));
    return;
  }
  await deleteDoc(doc(db, COLLECTION, id));
}

export function nextStatus(current) {
  const idx = ORDER_STATUSES.indexOf(current);
  if (idx < 0 || idx >= ORDER_STATUSES.length - 1) return null;
  return ORDER_STATUSES[idx + 1];
}

export function canEditOrderItems(order) {
  return Boolean(order && order.status !== 'served');
}

/**
 * Record payment on an order (no gateway — staff confirms cash/UPI/card).
 * @param {{ method?: string, paidAmount?: number, note?: string }} input
 */
export async function markOrderPaid(id, input = {}) {
  const orders = await listOrders();
  const order = orders.find((o) => o.id === id);
  if (!order) throw new Error('Order not found');

  const method = PAYMENT_METHODS.includes(input.method) ? input.method : 'cash';
  const amount =
    input.paidAmount != null && input.paidAmount !== ''
      ? Number(input.paidAmount)
      : order.total;
  if (!Number.isFinite(amount) || amount < 0) {
    throw new Error('Invalid paid amount');
  }

  let paymentStatus = 'paid';
  if (amount <= 0) paymentStatus = 'unpaid';
  else if (amount + 0.001 < order.total) paymentStatus = 'partial';

  const paidAt = new Date().toISOString();
  const patch = {
    paymentStatus,
    paymentMethod: paymentStatus === 'unpaid' ? '' : method,
    paidAmount: paymentStatus === 'unpaid' ? 0 : amount,
    paidAt: paymentStatus === 'unpaid' ? null : paidAt,
    paymentNote: String(input.note || '').trim(),
  };

  if (!isFirebaseConfigured) {
    const list = readLocal();
    const idx = list.findIndex((o) => o.id === id);
    if (idx < 0) throw new Error('Order not found');
    list[idx] = normalizeOrder(id, { ...list[idx], ...patch });
    writeLocal(list);
    return list[idx];
  }

  await updateDoc(doc(db, COLLECTION, id), patch);
  return normalizeOrder(id, { ...order, ...patch });
}

export async function markOrderUnpaid(id) {
  return markOrderPaid(id, { method: 'cash', paidAmount: 0, note: '' });
}

/** Newest order for a table (any kitchen status) — used for billing. */
export async function getLatestOrderForTable(tableNumber) {
  const table = Number(tableNumber);
  const orders = await listOrders();
  return orders.find((o) => o.tableNumber === table) || null;
}
