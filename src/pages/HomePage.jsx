import { Link } from 'react-router-dom';

export default function HomePage() {
  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-gradient-to-br from-teal-800 to-slate-900 px-6 py-10 text-white">
        <p className="text-sm uppercase tracking-widest text-teal-200">
          Day 5 · Board + Insights + roles
        </p>
        <h1 className="mt-2 text-3xl font-semibold">Restaurant operations with AI agents</h1>
        <p className="mt-3 max-w-xl text-teal-50/90">
          Staff take orders and ask questions. Specialist agents (Menu, Order, Insights)
          work behind one orchestrator. Switch Role in the header to see permissions.
        </p>
      </section>

      <section className="grid gap-3 sm:grid-cols-2">
        {[
          { to: '/menu', title: 'Menu', text: 'Day 2 — Owner edits · all can ask ✓' },
          { to: '/orders', title: 'Orders', text: 'Day 5 — kitchen board by status ✓' },
          { to: '/chat', title: 'Agents chat', text: 'Day 4–5 — routes Menu/Order/Insights ✓' },
          { to: '/insights', title: 'Insights', text: 'Day 5 — owner “what sold most?” ✓' },
        ].map((card) => (
          <Link
            key={card.to}
            to={card.to}
            className="rounded-xl border border-slate-200 bg-white p-4 hover:border-teal-600"
          >
            <h2 className="font-semibold text-slate-900">{card.title}</h2>
            <p className="mt-1 text-sm text-slate-500">{card.text}</p>
          </Link>
        ))}
      </section>

      <section className="rounded-xl border border-dashed border-slate-300 bg-white p-4 text-sm text-slate-600">
        <p className="font-medium text-slate-800">Today you learn (Day 5)</p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>Order board = kitchen columns (new → served)</li>
          <li>Insights Agent aggregates today’s orders</li>
          <li>Owner edits menu + sees insights; Staff orders; Kitchen moves board</li>
        </ul>
        <p className="mt-3">
          Try role switcher (header) ·{' '}
          <Link to="/insights" className="text-teal-700 hover:underline">
            Insights
          </Link>
        </p>
      </section>
    </div>
  );
}
