import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useRole } from '../auth/RoleContext.jsx';
import { listOrders } from '../services/orderService.js';
import { summarizeOrders } from '../services/insightsService.js';
import { runInsightsAgent } from '../agents/insightsAgent.js';

export default function InsightsPage() {
  const { canViewInsights, label } = useRole();
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [question, setQuestion] = useState('What sold most today?');
  const [agentReply, setAgentReply] = useState(null);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState('');

  async function refresh() {
    setLoading(true);
    setError('');
    try {
      const orders = await listOrders();
      setSummary(summarizeOrders(orders));
    } catch (err) {
      setError(err.message || 'Failed to load insights');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (canViewInsights) refresh();
  }, [canViewInsights]);

  async function onAsk(e) {
    e.preventDefault();
    setAsking(true);
    setAgentReply(null);
    try {
      setAgentReply(await runInsightsAgent(question));
      await refresh();
    } catch (err) {
      setAgentReply({ reply: err.message, agent: 'insights', mode: 'error' });
    } finally {
      setAsking(false);
    }
  }

  if (!canViewInsights) {
    return (
      <div data-testid="insights-locked" className="rounded-xl border border-amber-200 bg-amber-50 p-6">
        <p className="text-sm font-medium text-amber-900">Day 5 · Roles</p>
        <h1 data-testid="page-heading" className="mt-1 text-2xl font-semibold text-slate-900">
          Insights locked
        </h1>
        <p className="mt-3 text-slate-700">
          You are signed in as <strong>{label}</strong>. Only the <strong>Owner</strong> can
          view sales insights. Switch role in the header to Owner to continue.
        </p>
        <p className="mt-3 text-sm text-slate-600">
          Staff can take orders · Kitchen can move the board · Owner sees the business numbers.
        </p>
      </div>
    );
  }

  return (
    <div data-testid="page-insights" className="space-y-6">
      <header>
        <p className="text-sm font-medium text-teal-700">Day 5 · Insights + roles</p>
        <h1 data-testid="page-heading" className="mt-1 text-2xl font-semibold text-slate-900">
          Insights
        </h1>
        <p className="mt-2 text-slate-600">
          Owner view: today’s sales from Firestore orders. Ask the Insights Agent what sold most.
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

      {loading || !summary ? (
        <p className="text-sm text-slate-500">Loading…</p>
      ) : (
        <>
          <section data-testid="insights-summary" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat testId="stat-orders" label="Orders today" value={summary.orderCount} />
            <Stat testId="stat-items" label="Items sold" value={summary.itemCount} />
            <Stat
              testId="stat-order-total"
              label="Order total"
              value={`₹${summary.revenue}`}
              raw={summary.revenue}
            />
            <Stat
              testId="stat-collected"
              label="Collected"
              value={`₹${summary.collected ?? 0}`}
              raw={summary.collected ?? 0}
            />
          </section>
          {summary.unpaidTotal > 0 && (
            <p
              data-testid="insights-unpaid"
              data-value={summary.unpaidTotal}
              className="text-sm text-amber-800"
            >
              Unpaid still due: ₹{summary.unpaidTotal} — settle on{' '}
              <Link to="/billing" className="underline">
                Billing
              </Link>
              .
            </p>
          )}
        </>
      )}

      {summary?.topDish && (
        <p
          data-testid="insights-top-dish"
          data-dish={summary.topDish.name}
          className="rounded-lg border border-teal-100 bg-teal-50/70 px-4 py-3 text-sm text-slate-800"
        >
          Top seller:{' '}
          <strong>
            {summary.topDish.name} ({summary.topDish.qty}×, ₹{summary.topDish.revenue})
          </strong>
        </p>
      )}

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <h2 className="font-semibold text-slate-900">Ask Insights Agent</h2>
          <form onSubmit={onAsk} className="mt-3 space-y-3">
            <input
              data-testid="insights-agent-input"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
            />
            <button
              type="submit"
              data-testid="insights-agent-submit"
              disabled={asking}
              className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
            >
              {asking ? 'Thinking…' : 'Ask agent'}
            </button>
          </form>
          {agentReply && (
            <div
              data-testid="insights-agent-reply"
              className="mt-3 rounded-lg border border-teal-100 bg-teal-50/60 p-3 text-sm"
            >
              <p className="text-xs font-medium uppercase tracking-wide text-teal-800">
                {agentReply.agent} · {agentReply.mode || 'reply'}
              </p>
              <p
                data-testid="insights-agent-reply-text"
                className="mt-1 whitespace-pre-wrap text-slate-800"
              >
                {agentReply.reply}
              </p>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-slate-900">Ranked dishes today</h2>
            <button
              type="button"
              data-testid="insights-refresh"
              onClick={refresh}
              className="text-sm text-teal-700 hover:underline"
            >
              Refresh
            </button>
          </div>
          {!summary?.ranked?.length ? (
            <p data-testid="insights-ranked-empty" className="mt-3 text-sm text-slate-500">
              No sales yet.{' '}
              <Link to="/orders" className="text-teal-700 hover:underline">
                Create orders
              </Link>{' '}
              first.
            </p>
          ) : (
            <ol data-testid="insights-ranked" className="mt-3 space-y-2 text-sm">
              {summary.ranked.map((d, i) => (
                <li
                  key={d.name}
                  data-testid="ranked-row"
                  data-dish={d.name}
                  data-qty={d.qty}
                  data-revenue={d.revenue}
                  className="flex justify-between border-b border-slate-100 py-2"
                >
                  <span>
                    {i + 1}. {d.name}
                  </span>
                  <span className="text-slate-500">
                    {d.qty}× · ₹{d.revenue}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </div>
      </section>

      <section className="rounded-xl border border-dashed border-slate-300 bg-white p-4 text-sm text-slate-600">
        <p className="font-medium text-slate-800">Today you learn (Day 5)</p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>Insights Agent aggregates orders (not invent sales)</li>
          <li>Owner sees Insights; Staff / Kitchen do not</li>
          <li>Order board on Orders page for kitchen flow</li>
        </ul>
      </section>
    </div>
  );
}

function Stat({ label, value, testId, raw }) {
  return (
    <div
      data-testid={testId}
      data-value={raw != null ? raw : value}
      className="rounded-xl border border-slate-200 bg-white p-4"
    >
      <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-slate-900">{value}</p>
    </div>
  );
}
