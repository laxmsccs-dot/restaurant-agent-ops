import { useEffect, useState } from 'react';
import { listDishes } from '../services/menuService.js';
import {
  listOrders,
  createOrder,
  updateOrderStatus,
  removeOrder,
  nextStatus,
  getOrdersStorageMode,
  ORDER_STATUSES,
  addItemsToOrder,
  removeItemFromOrder,
  canEditOrderItems,
} from '../services/orderService.js';
import { runOrderAgent } from '../agents/orderAgent.js';
import { useRole } from '../auth/RoleContext.jsx';
import OrderBoard from '../components/OrderBoard.jsx';

export default function OrdersPage() {
  const {
    canCreateOrders,
    canUpdateOrderStatus,
    canEditMenu,
    label,
  } = useRole();
  const canDelete = canEditMenu;

  const [orders, setOrders] = useState([]);
  const [dishes, setDishes] = useState([]);
  const [tableNumber, setTableNumber] = useState('4');
  const [selectedDishId, setSelectedDishId] = useState('');
  const [qty, setQty] = useState('1');
  const [lineItems, setLineItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [agentMessage, setAgentMessage] = useState('Table 6 add 1 Tea');
  const [agentReply, setAgentReply] = useState(null);
  const [asking, setAsking] = useState(false);
  const [editingOrder, setEditingOrder] = useState(null);
  const [editDishId, setEditDishId] = useState('');
  const [editQty, setEditQty] = useState('1');
  const mode = getOrdersStorageMode();

  async function refresh() {
    setLoading(true);
    setError('');
    try {
      const [orderList, dishList] = await Promise.all([listOrders(), listDishes()]);
      setOrders(orderList);
      const available = dishList.filter((d) => d.available);
      setDishes(available);
      if (!selectedDishId && available.length) {
        setSelectedDishId(available[0].id);
        setEditDishId(available[0].id);
      }
      if (editingOrder) {
        const fresh = orderList.find((o) => o.id === editingOrder.id);
        setEditingOrder(fresh || null);
      }
    } catch (err) {
      setError(err.message || 'Failed to load orders');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  function addLineItem() {
    const dish = dishes.find((d) => d.id === selectedDishId);
    if (!dish) return;
    const amount = Math.max(1, Number(qty) || 1);
    setLineItems((prev) => {
      const existing = prev.find((i) => i.name === dish.name);
      if (existing) {
        return prev.map((i) =>
          i.name === dish.name ? { ...i, qty: i.qty + amount } : i,
        );
      }
      return [...prev, { name: dish.name, qty: amount, price: dish.price }];
    });
  }

  async function onCreate(e) {
    e.preventDefault();
    if (!canCreateOrders) return;
    setSaving(true);
    setError('');
    try {
      await createOrder({ tableNumber, items: lineItems });
      setLineItems([]);
      await refresh();
    } catch (err) {
      setError(err.message || 'Create failed');
    } finally {
      setSaving(false);
    }
  }

  async function onAdvance(order) {
    if (!canUpdateOrderStatus) return;
    const next = nextStatus(order.status);
    if (!next) return;
    setError('');
    try {
      await updateOrderStatus(order.id, next);
      await refresh();
    } catch (err) {
      setError(err.message || 'Status update failed');
    }
  }

  async function onDelete(id) {
    if (!canDelete) return;
    if (!confirm('Delete this order?')) return;
    try {
      await removeOrder(id);
      if (editingOrder?.id === id) setEditingOrder(null);
      await refresh();
    } catch (err) {
      setError(err.message || 'Delete failed');
    }
  }

  async function onAskAgent(e) {
    e.preventDefault();
    if (!canCreateOrders) return;
    setAsking(true);
    setAgentReply(null);
    try {
      const result = await runOrderAgent(agentMessage);
      setAgentReply(result);
      if (result.wrote) await refresh();
    } catch (err) {
      setAgentReply({ reply: err.message, agent: 'order', mode: 'error' });
    } finally {
      setAsking(false);
    }
  }

  async function onAddToEditing() {
    if (!editingOrder || !canCreateOrders) return;
    const dish = dishes.find((d) => d.id === editDishId);
    if (!dish) return;
    setError('');
    try {
      await addItemsToOrder(editingOrder.id, [
        { name: dish.name, qty: Math.max(1, Number(editQty) || 1), price: dish.price },
      ]);
      await refresh();
    } catch (err) {
      setError(err.message || 'Add item failed');
    }
  }

  async function onCancelLine(item) {
    if (!editingOrder || !canCreateOrders) return;
    if (!confirm(`Cancel ${item.qty}× ${item.name} from Table ${editingOrder.tableNumber}?`)) {
      return;
    }
    setError('');
    try {
      await removeItemFromOrder(editingOrder.id, item.name);
      await refresh();
    } catch (err) {
      setError(err.message || 'Cancel item failed');
    }
  }

  return (
    <div data-testid="page-orders" className="space-y-6">
      <header>
        <p className="text-sm font-medium text-teal-700">Orders · add / cancel items</p>
        <h1 data-testid="page-heading" className="mt-1 text-2xl font-semibold text-slate-900">
          Orders
        </h1>
        <p className="mt-2 text-slate-600">
          Role: <strong>{label}</strong>. Edit items on an open order, or ask the agent:{' '}
          <code className="rounded bg-slate-100 px-1 text-xs">Table 6 add 1 Tea</code> /{' '}
          <code className="rounded bg-slate-100 px-1 text-xs">Table 6 cancel Biryani</code>.
        </p>
        <p className="mt-2 text-xs text-slate-500">
          Storage:{' '}
          <span className="font-medium text-slate-700">
            {mode === 'firestore' ? 'Firestore' : 'localStorage'}
          </span>
          {' · '}Status: {ORDER_STATUSES.join(' → ')}
        </p>
      </header>

      {error && (
        <p
          data-testid="page-error"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
        >
          {error}
        </p>
      )}

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold text-slate-900">Order board</h2>
          <button
            type="button"
            data-testid="orders-refresh"
            onClick={refresh}
            className="text-sm text-teal-700 hover:underline"
          >
            Refresh
          </button>
        </div>
        {loading ? (
          <p className="text-sm text-slate-500">Loading…</p>
        ) : (
          <OrderBoard
            orders={orders}
            canUpdateStatus={canUpdateOrderStatus}
            canDelete={canDelete}
            canEditItems={canCreateOrders}
            onEditItems={setEditingOrder}
            editingId={editingOrder?.id}
            onAdvance={onAdvance}
            onDelete={onDelete}
          />
        )}
      </section>

      {editingOrder && canCreateOrders && (
        <section
          data-testid="order-edit-panel"
          data-order-id={editingOrder.id}
          className="rounded-xl border border-teal-200 bg-teal-50/40 p-4"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 data-testid="order-edit-title" className="font-semibold text-slate-900">
                Edit Table {editingOrder.tableNumber}{' '}
                <span className="text-xs font-normal uppercase text-slate-500">
                  ({editingOrder.status})
                </span>
              </h2>
              {!canEditOrderItems(editingOrder) && (
                <p data-testid="order-edit-locked" className="mt-1 text-sm text-amber-800">
                  Served orders cannot be edited.
                </p>
              )}
            </div>
            <button
              type="button"
              data-testid="order-edit-close"
              onClick={() => setEditingOrder(null)}
              className="text-sm text-slate-600 hover:underline"
            >
              Close
            </button>
          </div>

          {canEditOrderItems(editingOrder) && (
            <>
              <ul data-testid="order-edit-items" className="mt-3 space-y-2">
                {editingOrder.items.map((item) => (
                  <li
                    key={item.name}
                    data-testid="order-edit-item"
                    data-item-name={item.name}
                    data-qty={item.qty}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                  >
                    <span>
                      {item.qty}× {item.name} — ₹{item.price * item.qty}
                    </span>
                    <button
                      type="button"
                      data-testid="order-edit-cancel-item"
                      onClick={() => onCancelLine(item)}
                      className="rounded border border-red-200 px-2 py-1 text-xs text-red-700 hover:bg-red-50"
                    >
                      Cancel item
                    </button>
                  </li>
                ))}
              </ul>

              <div className="mt-3 flex flex-wrap items-end gap-2">
                <label className="block text-sm flex-1 min-w-[10rem]">
                  <span className="text-slate-600">Add dish</span>
                  <select
                    data-testid="order-edit-dish-select"
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2"
                    value={editDishId}
                    onChange={(e) => setEditDishId(e.target.value)}
                  >
                    {dishes.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} (₹{d.price})
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-sm w-20">
                  <span className="text-slate-600">Qty</span>
                  <input
                    type="number"
                    min="1"
                    data-testid="order-edit-qty-input"
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2"
                    value={editQty}
                    onChange={(e) => setEditQty(e.target.value)}
                  />
                </label>
                <button
                  type="button"
                  data-testid="order-edit-add"
                  onClick={onAddToEditing}
                  className="rounded-md bg-teal-700 px-3 py-2 text-sm font-medium text-white hover:bg-teal-800"
                >
                  Add to order
                </button>
              </div>
            </>
          )}
        </section>
      )}

      {canCreateOrders ? (
        <section className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <h2 className="font-semibold text-slate-900">Create order (manual)</h2>
            <form data-testid="order-form" onSubmit={onCreate} className="mt-3 space-y-3">
              <label className="block text-sm">
                <span className="text-slate-600">Table number</span>
                <input
                  type="number"
                  min="1"
                  data-testid="order-table-input"
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                  value={tableNumber}
                  onChange={(e) => setTableNumber(e.target.value)}
                  required
                />
              </label>
              <div className="flex flex-wrap gap-2 items-end">
                <label className="block text-sm flex-1 min-w-[10rem]">
                  <span className="text-slate-600">Dish</span>
                  <select
                    data-testid="order-dish-select"
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                    value={selectedDishId}
                    onChange={(e) => setSelectedDishId(e.target.value)}
                  >
                    {dishes.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} (₹{d.price})
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-sm w-20">
                  <span className="text-slate-600">Qty</span>
                  <input
                    type="number"
                    min="1"
                    data-testid="order-qty-input"
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                    value={qty}
                    onChange={(e) => setQty(e.target.value)}
                  />
                </label>
                <button
                  type="button"
                  data-testid="order-add-item"
                  onClick={addLineItem}
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm"
                >
                  Add item
                </button>
              </div>
              {lineItems.length > 0 && (
                <ul data-testid="order-line-items" className="text-sm space-y-1">
                  {lineItems.map((item) => (
                    <li key={item.name} data-testid="order-line-item" data-item-name={item.name}>
                      {item.qty}× {item.name} — ₹{item.price * item.qty}
                    </li>
                  ))}
                </ul>
              )}
              <button
                type="submit"
                data-testid="order-submit"
                disabled={saving || !lineItems.length}
                className="rounded-md bg-teal-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
              >
                {saving ? 'Saving…' : 'Create order'}
              </button>
            </form>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <h2 className="font-semibold text-slate-900">Ask Order Agent</h2>
            <p className="mt-1 text-xs text-slate-500">
              create · add · cancel — e.g. Table 6 add 1 Tea
            </p>
            <form onSubmit={onAskAgent} className="mt-3 space-y-3">
              <input
                data-testid="order-agent-input"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                value={agentMessage}
                onChange={(e) => setAgentMessage(e.target.value)}
              />
              <button
                type="submit"
                data-testid="order-agent-submit"
                disabled={asking}
                className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
              >
                {asking ? 'Working…' : 'Ask agent'}
              </button>
            </form>
            {agentReply && (
              <div
                data-testid="order-agent-reply"
                className="mt-3 rounded-lg border border-teal-100 bg-teal-50/60 p-3 text-sm"
              >
                <p className="text-xs font-medium uppercase text-teal-800">
                  {agentReply.agent} · {agentReply.mode || 'reply'}
                  {agentReply.wrote ? ' · wrote to DB' : ''}
                </p>
                <p data-testid="order-agent-reply-text" className="mt-1 whitespace-pre-wrap">
                  {agentReply.reply}
                </p>
              </div>
            )}
          </div>
        </section>
      ) : (
        <p className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">
          As <strong>{label}</strong> you can move tickets on the board, but not edit items.
          Switch to Staff or Owner.
        </p>
      )}
    </div>
  );
}
