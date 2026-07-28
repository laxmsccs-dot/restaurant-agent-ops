export default function Placeholder({ day, title, learn }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6">
      <p className="text-sm font-medium text-teal-700">{day} · coming next</p>
      <h1 className="mt-1 text-2xl font-semibold">{title}</h1>
      <p className="mt-3 text-slate-600">{learn}</p>
    </div>
  );
}
