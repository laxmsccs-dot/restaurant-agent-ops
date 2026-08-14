import { Link } from 'react-router-dom';

export default function HomePage() {
  return (
    <div data-testid="page-home" className="space-y-6">
      <section className="rounded-2xl bg-gradient-to-br from-teal-800 to-slate-900 px-6 py-10 text-white">
        <p className="text-sm uppercase tracking-widest text-teal-200">
          Ops · Menu · Orders · Billing · Stock · Agents
        </p>
        <h1 data-testid="page-heading" className="mt-2 text-3xl font-semibold">
          Restaurant operations with AI agents
        </h1>
        <p className="mt-3 max-w-xl text-teal-50/90">
          Orders, GST bills, grocery stock, and specialist agents behind one orchestrator.
          Switch Role in the header to see permissions.
        </p>
      </section>

      <section className="grid gap-3 sm:grid-cols-2">
        {[
          { to: '/menu', title: 'Menu', text: 'Dishes · Owner edits ✓' },
          { to: '/orders', title: 'Orders', text: 'Kitchen board by status ✓' },
          { to: '/billing', title: 'Billing', text: 'Print bill · mark paid + GST ✓' },
          { to: '/stock', title: 'Stock', text: 'Groceries · purchase / use / low ✓' },
          { to: '/chat', title: 'Agents chat', text: 'Menu/Order/Payment/Stock/Insights ✓' },
          { to: '/insights', title: 'Insights', text: 'Owner sales summary ✓' },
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
        <p className="font-medium text-slate-800">Stock tip</p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>Purchase = stock in · Use / waste = stock out</li>
          <li>Low stock when qty ≤ reorder level</li>
          <li>Chat: “purchased 10 kg rice” or “show low stock”</li>
        </ul>
        <p className="mt-3">
          <Link to="/stock" className="text-teal-700 hover:underline">
            Open Stock
          </Link>
        </p>
      </section>
    </div>
  );
}
