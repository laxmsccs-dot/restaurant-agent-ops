import { useEffect, useState } from 'react';
import { useRole } from '../auth/RoleContext.jsx';
import {
  listStockItems,
  addStockItem,
  updateStockItem,
  removeStockItem,
  adjustStock,
  seedStockIfEmpty,
  summarizeStock,
  getStockStorageMode,
  listStockMovements,
  summarizeMovements,
  STOCK_UNITS,
  WASTE_PURPOSE,
  OTHER_PURPOSE,
} from '../services/stockService.js';
import { listDishes } from '../services/menuService.js';
import { runStockAgent } from '../agents/stockAgent.js';

const emptyForm = {
  name: '',
  unit: 'kg',
  qtyOnHand: '',
  reorderLevel: '',
  lastCost: '',
  category: 'General',
};

export default function StockPage() {
  const { canManageStock, canViewStock, label } = useRole();
  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [adjustId, setAdjustId] = useState('');
  const [adjustQty, setAdjustQty] = useState('1');
  const [adjustMode, setAdjustMode] = useState('purchase');
  const [adjustPurpose, setAdjustPurpose] = useState('');
  const [adjustNote, setAdjustNote] = useState('');
  const [dishes, setDishes] = useState([]);
  const [agentMessage, setAgentMessage] = useState('purchased 10 kg rice');
  const [agentReply, setAgentReply] = useState(null);
  const [asking, setAsking] = useState(false);
  const [historyItem, setHistoryItem] = useState(null);
  const [historyMoves, setHistoryMoves] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyView, setHistoryView] = useState('rows');
  const mode = getStockStorageMode();

  async function refresh() {
    setLoading(true);
    setError('');
    try {
      await seedStockIfEmpty();
      const [list, dishList] = await Promise.all([listStockItems(), listDishes()]);
      setItems(list);
      setDishes(dishList);
      if (!adjustPurpose && dishList.length) setAdjustPurpose(dishList[0].name);
      setSummary(summarizeStock(list));
      if (!adjustId && list.length) setAdjustId(list[0].id);
      if (historyItem) {
        const fresh = list.find((i) => i.id === historyItem.id) || null;
        setHistoryItem(fresh);
        setHistoryMoves(fresh ? await listStockMovements(fresh.id) : []);
      }
    } catch (err) {
      setError(err.message || 'Failed to load stock');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (canViewStock) refresh();
  }, [canViewStock]);

  function startEdit(item) {
    setEditingId(item.id);
    setForm({
      name: item.name,
      unit: item.unit,
      qtyOnHand: String(item.qtyOnHand),
      reorderLevel: String(item.reorderLevel),
      lastCost: String(item.lastCost || ''),
      category: item.category || 'General',
    });
  }

  function resetForm() {
    setEditingId(null);
    setForm(emptyForm);
  }

  async function onSubmit(e) {
    e.preventDefault();
    if (!canManageStock) return;
    setSaving(true);
    setError('');
    try {
      const payload = {
        ...form,
        qtyOnHand: Number(form.qtyOnHand) || 0,
        reorderLevel: Number(form.reorderLevel) || 0,
        lastCost: Number(form.lastCost) || 0,
      };
      if (editingId) await updateStockItem(editingId, payload);
      else await addStockItem(payload);
      resetForm();
      await refresh();
    } catch (err) {
      setError(err.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  }

  async function onDelete(id) {
    if (!canManageStock || !confirm('Remove this grocery item?')) return;
    try {
      await removeStockItem(id);
      if (editingId === id) resetForm();
      await refresh();
    } catch (err) {
      setError(err.message || 'Delete failed');
    }
  }

  async function onAdjust(e) {
    e.preventDefault();
    if (!canManageStock || !adjustId) return;
    setSaving(true);
    setError('');
    try {
      const qty = Math.abs(Number(adjustQty) || 0);
      if (!qty) throw new Error('Enter a quantity');
      const isWaste = adjustMode === 'waste';
      const delta = adjustMode === 'purchase' ? qty : -qty;
      if (adjustMode === 'use' && !adjustPurpose) {
        throw new Error('Choose which dish this stock is used for');
      }
      await adjustStock(adjustId, {
        delta,
        waste: isWaste,
        purpose: adjustMode === 'use' ? adjustPurpose : isWaste ? WASTE_PURPOSE : '',
        note: adjustNote,
      });
      setAdjustQty('1');
      setAdjustNote('');
      await refresh();
    } catch (err) {
      setError(err.message || 'Adjust failed');
    } finally {
      setSaving(false);
    }
  }

  async function openHistory(item) {
    if (historyItem?.id === item.id) {
      setHistoryItem(null);
      setHistoryMoves([]);
      return;
    }
    setHistoryItem(item);
    setHistoryLoading(true);
    try {
      setHistoryMoves(await listStockMovements(item.id));
    } catch (err) {
      setError(err.message || 'Failed to load history');
      setHistoryMoves([]);
    } finally {
      setHistoryLoading(false);
    }
  }

  async function onAsk(e) {
    e.preventDefault();
    if (!canManageStock) return;
    setAsking(true);
    setAgentReply(null);
    try {
      setAgentReply(await runStockAgent(agentMessage));
      await refresh();
    } catch (err) {
      setAgentReply({ reply: err.message, mode: 'error' });
    } finally {
      setAsking(false);
    }
  }

  if (!canViewStock) {
    return (
      <div data-testid="stock-locked" className="rounded-xl border border-amber-200 bg-amber-50 p-6">
        <h1 data-testid="page-heading" className="text-2xl font-semibold">
          Stock locked
        </h1>
        <p className="mt-3 text-slate-700">
          Role <strong>{label}</strong> cannot view groceries. Switch to Owner or Staff /
          Waiter.
        </p>
      </div>
    );
  }

  return (
    <div data-testid="page-stock" className="space-y-6">
      <header>
        <p className="text-sm font-medium text-teal-700">Stock · groceries</p>
        <h1 data-testid="page-heading" className="mt-1 text-2xl font-semibold text-slate-900">
          Stock
        </h1>
        <p className="mt-2 text-slate-600">
          Track purchases (stock in) and kitchen use / waste (stock out). Low-stock when qty ≤
          reorder level. Storage: {mode}.
        </p>
      </header>

      {error && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      )}

      {summary && (
        <section className="grid gap-3 sm:grid-cols-3">
          <Stat label="Items" value={summary.itemCount} />
          <Stat label="Low stock" value={summary.lowCount} warn={summary.lowCount > 0} />
          <Stat label="Est. value" value={`₹${summary.estimatedValue}`} />
        </section>
      )}

      {canManageStock && (
        <section className="grid gap-4 lg:grid-cols-2">
          <form
            onSubmit={onSubmit}
            className="space-y-3 rounded-xl border border-slate-200 bg-white p-4"
          >
            <h2 className="font-semibold text-slate-900">
              {editingId ? 'Edit item' : 'Add grocery'}
            </h2>
            <input
              required
              placeholder="Name (e.g. Rice)"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={form.unit}
                onChange={(e) => setForm((f) => ({ ...f, unit: e.target.value }))}
                className="rounded-md border border-slate-300 px-3 py-2 text-sm"
              >
                {STOCK_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
              <input
                placeholder="Category"
                value={form.category}
                onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                className="rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <input
                type="number"
                min="0"
                step="0.1"
                placeholder="Qty"
                value={form.qtyOnHand}
                onChange={(e) => setForm((f) => ({ ...f, qtyOnHand: e.target.value }))}
                className="rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="number"
                min="0"
                step="0.1"
                placeholder="Reorder at"
                value={form.reorderLevel}
                onChange={(e) => setForm((f) => ({ ...f, reorderLevel: e.target.value }))}
                className="rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="number"
                min="0"
                step="1"
                placeholder="Cost/unit ₹"
                value={form.lastCost}
                onChange={(e) => setForm((f) => ({ ...f, lastCost: e.target.value }))}
                className="rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={saving}
                className="rounded-md bg-teal-700 px-4 py-2 text-sm text-white hover:bg-teal-800 disabled:opacity-50"
              >
                {saving ? '…' : editingId ? 'Update' : 'Add'}
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="rounded-md border border-slate-300 px-4 py-2 text-sm"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <form
            onSubmit={onAdjust}
            className="space-y-3 rounded-xl border border-slate-200 bg-white p-4"
          >
            <h2 className="font-semibold text-slate-900">Quick adjust</h2>
            <p className="text-sm text-slate-500">
              Purchase adds stock · Use asks which dish it went into · Waste is tracked
              separately
            </p>
            <select
              value={adjustId}
              onChange={(e) => setAdjustId(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            >
              {items.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name} ({i.qtyOnHand} {i.unit})
                </option>
              ))}
            </select>
            <div className="flex flex-wrap gap-2">
              <select
                value={adjustMode}
                onChange={(e) => setAdjustMode(e.target.value)}
                className="rounded-md border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="purchase">Purchase (+)</option>
                <option value="use">Use for dish (−)</option>
                <option value="waste">Waste / spoilage (−)</option>
              </select>
              <input
                type="number"
                min="0.1"
                step="0.1"
                value={adjustQty}
                onChange={(e) => setAdjustQty(e.target.value)}
                className="w-28 rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            {adjustMode === 'use' && (
              <label className="block text-sm text-slate-700">
                Used for
                <select
                  value={adjustPurpose}
                  onChange={(e) => setAdjustPurpose(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                >
                  {dishes.map((d) => (
                    <option key={d.id} value={d.name}>
                      {d.name}
                    </option>
                  ))}
                  <option value={OTHER_PURPOSE}>{OTHER_PURPOSE}</option>
                </select>
              </label>
            )}

            <input
              placeholder={
                adjustMode === 'waste'
                  ? 'Reason (spoiled, spillage…)'
                  : 'Note (optional)'
              }
              value={adjustNote}
              onChange={(e) => setAdjustNote(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />

            <button
              type="submit"
              disabled={saving || !items.length}
              className="rounded-md bg-slate-900 px-4 py-2 text-sm text-white disabled:opacity-50"
            >
              Apply
            </button>
          </form>
        </section>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <h2 className="font-semibold text-slate-900">Inventory</h2>
        {loading ? (
          <p className="mt-3 text-sm text-slate-500">Loading…</p>
        ) : items.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">No groceries yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100">
            {items.map((item) => (
              <li key={item.id} className="py-3">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-medium text-slate-900">
                      {item.name}{' '}
                      {item.lowStock && (
                        <span className="rounded bg-amber-100 px-1.5 py-0.5 text-xs text-amber-900">
                          low stock
                        </span>
                      )}
                    </p>
                    <p className="text-sm text-slate-600">
                      {item.qtyOnHand} {item.unit} · reorder ≤ {item.reorderLevel} {item.unit} ·{' '}
                      {item.category}
                      {item.lastCost ? ` · ~₹${item.lastCost}/${item.unit}` : ''}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => openHistory(item)}
                      className={`rounded border px-2 py-1 text-xs ${
                        historyItem?.id === item.id
                          ? 'border-teal-600 bg-teal-50 text-teal-800'
                          : 'border-slate-300 text-slate-700'
                      }`}
                    >
                      {historyItem?.id === item.id ? 'Hide history' : 'View history'}
                    </button>
                    {canManageStock && (
                      <>
                        <button
                          type="button"
                          onClick={() => startEdit(item)}
                          className="rounded border border-slate-300 px-2 py-1 text-xs"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(item.id)}
                          className="rounded border border-red-200 px-2 py-1 text-xs text-red-700"
                        >
                          Delete
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {historyItem?.id === item.id && (
                  <StockHistory
                    item={item}
                    moves={historyMoves}
                    loading={historyLoading}
                    view={historyView}
                    onViewChange={setHistoryView}
                  />
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {canManageStock && (
        <section className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4">
          <h2 className="font-semibold text-slate-900">Stock Agent</h2>
          <p className="mt-1 text-sm text-slate-500">
            “purchased 10 kg rice” · “used 2 kg onion” · “show low stock”
          </p>
          <form onSubmit={onAsk} className="mt-3 flex flex-col gap-2 sm:flex-row">
            <input
              value={agentMessage}
              onChange={(e) => setAgentMessage(e.target.value)}
              className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={asking}
              className="rounded-md bg-slate-900 px-4 py-2 text-sm text-white disabled:opacity-50"
            >
              {asking ? '…' : 'Ask'}
            </button>
          </form>
          {agentReply && (
            <p className="mt-3 whitespace-pre-wrap rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm">
              {agentReply.reply}
            </p>
          )}
        </section>
      )}
    </div>
  );
}

function StockHistory({ item, moves, loading, view, onViewChange }) {
  if (loading) {
    return <p className="mt-3 text-sm text-slate-500">Loading history…</p>;
  }
  if (!moves.length) {
    return (
      <p className="mt-3 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-500">
        No movements recorded yet for {item.name}. Purchase or use some stock to start the
        history.
      </p>
    );
  }

  const totals = summarizeMovements(moves);

  return (
    <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-slate-700">
          Stock in <strong>{totals.stockIn} {item.unit}</strong>
          {totals.opening ? (
            <span className="text-slate-500">
              {' '}
              (opening {totals.opening}, purchased {totals.purchased})
            </span>
          ) : null}{' '}
          · used <strong>{totals.used} {item.unit}</strong>
          {totals.wasted ? (
            <>
              {' '}· wasted{' '}
              <strong className="text-amber-800">
                {totals.wasted} {item.unit}
              </strong>
            </>
          ) : null}
          {totals.corrected ? (
            <>
              {' '}· corrections{' '}
              <strong>
                {totals.corrected > 0 ? '+' : '−'}
                {Math.abs(totals.corrected)} {item.unit}
              </strong>
            </>
          ) : null}{' '}
          · {totals.moveCount} {totals.moveCount === 1 ? 'entry' : 'entries'}
        </p>
        <div className="flex gap-1">
          {[
            { id: 'rows', label: 'Entries' },
            { id: 'byDate', label: 'By date' },
            { id: 'byDish', label: 'By dish' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onViewChange(tab.id)}
              className={`rounded px-2 py-1 text-xs ${
                view === tab.id
                  ? 'bg-slate-900 text-white'
                  : 'border border-slate-300 bg-white text-slate-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3 overflow-x-auto">
        {view === 'byDish' ? (
          totals.byPurpose.length === 0 ? (
            <p className="text-sm text-slate-500">
              No usage recorded yet. Use “Use for dish” in Quick adjust to see the split.
            </p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-slate-500">
                  <th className="py-1 pr-3">Used for</th>
                  <th className="py-1 pr-3 text-right">Qty</th>
                  <th className="py-1 pr-3 text-right">Share</th>
                  <th className="py-1 text-right">Entries</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {totals.byPurpose.map((row) => (
                  <tr key={row.purpose}>
                    <td className="py-1.5 pr-3 text-slate-800">
                      {row.purpose}
                      {row.waste && (
                        <span className="ml-1 rounded bg-amber-50 px-1.5 py-0.5 text-xs text-amber-800">
                          waste
                        </span>
                      )}
                    </td>
                    <td className="py-1.5 pr-3 text-right text-slate-800">
                      {row.qty} {item.unit}
                    </td>
                    <td className="py-1.5 pr-3 text-right text-slate-500">
                      {totals.stockOut
                        ? `${Math.round((row.qty / totals.stockOut) * 100)}%`
                        : '—'}
                    </td>
                    <td className="py-1.5 text-right text-slate-500">{row.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )
        ) : view === 'byDate' ? (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wide text-slate-500">
                <th className="py-1 pr-3">Date</th>
                <th className="py-1 pr-3 text-right">Stock in</th>
                <th className="py-1 pr-3 text-right">Used</th>
                <th className="py-1 pr-3 text-right">Wasted</th>
                <th className="py-1 pr-3 text-right">Corrections</th>
                <th className="py-1 text-right">Entries</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {totals.byDate.map((row) => (
                <tr key={row.date}>
                  <td className="py-1.5 pr-3 text-slate-800">{row.date}</td>
                  <td className="py-1.5 pr-3 text-right text-emerald-800">
                    {row.stockIn ? `+${row.stockIn} ${item.unit}` : '—'}
                  </td>
                  <td className="py-1.5 pr-3 text-right text-slate-700">
                    {row.used ? `−${row.used} ${item.unit}` : '—'}
                  </td>
                  <td className="py-1.5 pr-3 text-right text-amber-800">
                    {row.wasted ? `−${row.wasted} ${item.unit}` : '—'}
                  </td>
                  <td className="py-1.5 pr-3 text-right text-slate-600">
                    {row.corrected
                      ? `${row.corrected > 0 ? '+' : '−'}${Math.abs(row.corrected)} ${item.unit}`
                      : '—'}
                  </td>
                  <td className="py-1.5 text-right text-slate-500">{row.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wide text-slate-500">
                <th className="py-1 pr-3">When</th>
                <th className="py-1 pr-3">Type</th>
                <th className="py-1 pr-3">Used for</th>
                <th className="py-1 pr-3 text-right">Qty</th>
                <th className="py-1 pr-3 text-right">Balance</th>
                <th className="py-1">By</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {moves.map((move) => (
                <tr key={move.id}>
                  <td className="py-1.5 pr-3 text-slate-800">
                    {new Date(move.at).toLocaleString('en-IN')}
                  </td>
                  <td className="py-1.5 pr-3">
                    <span
                      className={`rounded px-1.5 py-0.5 text-xs ${
                        move.type === 'purchase'
                          ? 'bg-emerald-50 text-emerald-800'
                          : move.type === 'waste'
                            ? 'bg-amber-100 text-amber-900'
                            : move.type === 'use'
                              ? 'bg-sky-50 text-sky-800'
                              : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {move.type}
                    </span>
                  </td>
                  <td className="py-1.5 pr-3 text-slate-700">
                    {move.purpose || '—'}
                    {move.note && (
                      <span className="block text-xs text-slate-400">{move.note}</span>
                    )}
                  </td>
                  <td className="py-1.5 pr-3 text-right text-slate-800">
                    {move.direction === -1 ? '−' : '+'}
                    {move.qty} {move.unit}
                  </td>
                  <td className="py-1.5 pr-3 text-right text-slate-600">
                    {move.qtyAfter} {move.unit}
                  </td>
                  <td className="py-1.5 text-slate-500">{move.source}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value, warn }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
      <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
      <p
        className={`mt-1 text-lg font-semibold ${warn ? 'text-amber-800' : 'text-slate-900'}`}
      >
        {value}
      </p>
    </div>
  );
}
