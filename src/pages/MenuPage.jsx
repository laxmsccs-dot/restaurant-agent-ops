import { useEffect, useState } from 'react';
import {
  listDishes,
  addDish,
  updateDish,
  removeDish,
  seedMenuIfEmpty,
  dedupeMenuByName,
  getMenuStorageMode,
} from '../services/menuService.js';
import { runMenuAgent } from '../agents/menuAgent.js';
import { useRole } from '../auth/RoleContext.jsx';

const emptyForm = {
  name: '',
  price: '',
  category: 'Main',
  vegetarian: true,
  available: true,
  description: '',
};

export default function MenuPage() {
  const { canEditMenu, label } = useRole();
  const [dishes, setDishes] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [question, setQuestion] = useState("What's vegetarian?");
  const [agentReply, setAgentReply] = useState(null);
  const [asking, setAsking] = useState(false);
  const mode = getMenuStorageMode();

  async function refresh() {
    setLoading(true);
    setError('');
    try {
      if (mode === 'firestore') {
        await seedMenuIfEmpty();
        // Cleans doubles from an earlier race (Strict Mode double-mount)
        await dedupeMenuByName();
      }
      setDishes(await listDishes());
    } catch (err) {
      setError(err.message || 'Failed to load menu');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  function startEdit(dish) {
    setEditingId(dish.id);
    setForm({
      name: dish.name,
      price: String(dish.price),
      category: dish.category,
      vegetarian: dish.vegetarian,
      available: dish.available,
      description: dish.description || '',
    });
  }

  function resetForm() {
    setEditingId(null);
    setForm(emptyForm);
  }

  async function onSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (editingId) {
        await updateDish(editingId, form);
      } else {
        await addDish(form);
      }
      resetForm();
      setDishes(await listDishes());
    } catch (err) {
      setError(err.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  }

  async function onDelete(id) {
    if (!confirm('Remove this dish?')) return;
    setError('');
    try {
      await removeDish(id);
      if (editingId === id) resetForm();
      setDishes(await listDishes());
    } catch (err) {
      setError(err.message || 'Delete failed');
    }
  }

  async function onAsk(e) {
    e.preventDefault();
    setAsking(true);
    setAgentReply(null);
    try {
      const result = await runMenuAgent(question);
      setAgentReply(result);
    } catch (err) {
      setAgentReply({ reply: err.message, agent: 'menu', mode: 'error' });
    } finally {
      setAsking(false);
    }
  }

  return (
    <div data-testid="page-menu" className="space-y-6">
      <header>
        <p className="text-sm font-medium text-teal-700">Day 2 · Menu + Menu Agent</p>
        <h1 data-testid="page-heading" className="mt-1 text-2xl font-semibold text-slate-900">
          Menu
        </h1>
        <p className="mt-2 text-slate-600">
          Add and edit dishes, then ask the Menu Agent (e.g. “what’s vegetarian?”). The agent
          reads your menu data — it does not invent dishes.
        </p>
        <p className="mt-2 text-xs text-slate-500">
          Storage:{' '}
          <span className="font-medium text-slate-700">
            {mode === 'firestore' ? 'Firestore' : 'localStorage (set VITE_FIREBASE_* in .env)'}
          </span>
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

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <h2 className="font-semibold text-slate-900">
            {canEditMenu ? (editingId ? 'Edit dish' : 'Add dish') : 'Menu edit (owner only)'}
          </h2>
          {!canEditMenu ? (
            <p className="mt-3 text-sm text-slate-600">
              You are <strong>{label}</strong>. Only the Owner can add or edit dishes. You can
              still ask the Menu Agent on the right.
            </p>
          ) : (
          <form data-testid="dish-form" onSubmit={onSubmit} className="mt-3 space-y-3">
            <label className="block text-sm">
              <span className="text-slate-600">Name</span>
              <input
                data-testid="dish-name-input"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-sm">
                <span className="text-slate-600">Price (₹)</span>
                <input
                  type="number"
                  min="0"
                  data-testid="dish-price-input"
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                  required
                />
              </label>
              <label className="block text-sm">
                <span className="text-slate-600">Category</span>
                <input
                  data-testid="dish-category-input"
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                />
              </label>
            </div>
            <label className="block text-sm">
              <span className="text-slate-600">Description</span>
              <input
                data-testid="dish-description-input"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </label>
            <div className="flex flex-wrap gap-4 text-sm">
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  data-testid="dish-vegetarian-checkbox"
                  checked={form.vegetarian}
                  onChange={(e) => setForm({ ...form, vegetarian: e.target.checked })}
                />
                Vegetarian
              </label>
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  data-testid="dish-available-checkbox"
                  checked={form.available}
                  onChange={(e) => setForm({ ...form, available: e.target.checked })}
                />
                Available
              </label>
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                data-testid="dish-submit"
                disabled={saving}
                className="rounded-md bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60"
              >
                {saving ? 'Saving…' : editingId ? 'Update' : 'Add dish'}
              </button>
              {editingId && (
                <button
                  type="button"
                  data-testid="dish-cancel-edit"
                  onClick={resetForm}
                  className="rounded-md border border-slate-300 px-4 py-2 text-sm text-slate-700"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <h2 className="font-semibold text-slate-900">Ask Menu Agent</h2>
          <p className="mt-1 text-sm text-slate-500">
            Key stays on the server (<code className="rounded bg-slate-100 px-1">GEMINI_API_KEY</code>
            ). Without it, rule-based answers still use your dishes.
          </p>
          <form onSubmit={onAsk} className="mt-3 space-y-3">
            <input
              data-testid="menu-agent-input"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="What's vegetarian?"
            />
            <button
              type="submit"
              data-testid="menu-agent-submit"
              disabled={asking}
              className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {asking ? 'Thinking…' : 'Ask agent'}
            </button>
          </form>
          {agentReply && (
            <div
              data-testid="menu-agent-reply"
              className="mt-3 rounded-lg border border-teal-100 bg-teal-50/60 p-3 text-sm"
            >
              <p className="text-xs font-medium uppercase tracking-wide text-teal-800">
                {agentReply.agent} · {agentReply.mode || 'reply'}
              </p>
              <p
                data-testid="menu-agent-reply-text"
                className="mt-1 text-slate-800 whitespace-pre-wrap"
              >
                {agentReply.reply}
              </p>
              {agentReply.note && (
                <p className="mt-2 text-xs text-amber-800 bg-amber-50 border border-amber-100 rounded px-2 py-1">
                  {agentReply.note}
                </p>
              )}
            </div>
          )}
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-100 px-4 py-3 flex items-center justify-between">
          <h2 data-testid="dish-count" data-count={dishes.length} className="font-semibold text-slate-900">
            Dishes ({dishes.length})
          </h2>
          <button
            type="button"
            data-testid="menu-refresh"
            onClick={refresh}
            className="text-sm text-teal-700 hover:underline"
          >
            Refresh
          </button>
        </div>
        {loading ? (
          <p className="p-4 text-sm text-slate-500">Loading…</p>
        ) : dishes.length === 0 ? (
          <p data-testid="dish-empty" className="p-4 text-sm text-slate-500">
            No dishes yet — add one on the left.
          </p>
        ) : (
          <ul data-testid="dish-list" className="divide-y divide-slate-100">
            {dishes.map((dish) => (
              <li
                key={dish.id}
                data-testid="dish-row"
                data-dish-name={dish.name}
                data-price={dish.price}
                className="flex flex-wrap items-start justify-between gap-3 px-4 py-3"
              >
                <div>
                  <p data-testid="dish-row-name" className="font-medium text-slate-900">
                    {dish.name}{' '}
                    <span className="font-normal text-slate-500">₹{dish.price}</span>
                  </p>
                  <p data-testid="dish-row-meta" className="text-sm text-slate-500">
                    {dish.category}
                    {dish.vegetarian ? ' · veg' : ' · non-veg'}
                    {dish.available ? '' : ' · unavailable'}
                  </p>
                  {dish.description && (
                    <p className="mt-0.5 text-sm text-slate-600">{dish.description}</p>
                  )}
                </div>
                {canEditMenu && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    data-testid="dish-edit"
                    onClick={() => startEdit(dish)}
                    className="rounded-md border border-slate-200 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    data-testid="dish-delete"
                    onClick={() => onDelete(dish.id)}
                    className="rounded-md border border-red-200 px-3 py-1.5 text-sm text-red-700 hover:bg-red-50"
                  >
                    Delete
                  </button>
                </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-xl border border-dashed border-slate-300 bg-white p-4 text-sm text-slate-600">
        <p className="font-medium text-slate-800">Today you learn (Day 2)</p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>Firestore <code className="rounded bg-slate-100 px-1">menu</code> collection (or local fallback)</li>
          <li>
            Services vs pages: UI calls <code className="rounded bg-slate-100 px-1">menuService</code>
          </li>
          <li>Menu Agent reads business data before answering</li>
          <li>Why <code className="rounded bg-slate-100 px-1">GEMINI_API_KEY</code> must not use the VITE_ prefix</li>
        </ul>
      </section>
    </div>
  );
}
