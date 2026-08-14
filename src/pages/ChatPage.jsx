import { useState } from 'react';
import { Link } from 'react-router-dom';
import { runOrchestrator } from '../agents/orchestrator.js';
import { useRole } from '../auth/RoleContext.jsx';

const EXAMPLES = [
  { label: 'Menu', text: "What's vegetarian?" },
  { label: 'Order', text: 'Table 4: 2 Masala Dosa, 1 Filter Coffee' },
  { label: 'Add', text: 'Table 6 add 1 Tea' },
  { label: 'Cancel', text: 'Table 6 cancel Chicken Biryani' },
  { label: 'Pay', text: 'Table 6 paid by UPI' },
  { label: 'Unpaid', text: 'Show unpaid bills' },
  { label: 'Stock', text: 'purchased 10 kg rice' },
  { label: 'Low', text: 'show low stock' },
  { label: 'Insights', text: 'What sold most today?' },
];

export default function ChatPage() {
  const { canUseChat, role, label } = useRole();
  const [input, setInput] = useState("What's vegetarian?");
  const [messages, setMessages] = useState([
    {
      role: 'system',
      text: 'One chat box. Orchestrator routes to Menu, Order, Payment, Stock, or Insights (owner).',
    },
  ]);
  const [busy, setBusy] = useState(false);

  if (!canUseChat) {
    return (
      <div data-testid="chat-locked" className="rounded-xl border border-amber-200 bg-amber-50 p-6">
        <h1 data-testid="page-heading" className="text-2xl font-semibold">
          Agents chat
        </h1>
        <p className="mt-3 text-slate-700">
          Role <strong>{label}</strong> uses the Orders board, not chat. Switch to Staff or
          Owner to use Agents chat.
        </p>
      </div>
    );
  }

  async function onSend(e) {
    e?.preventDefault();
    const text = input.trim();
    if (!text || busy) return;

    setBusy(true);
    setMessages((prev) => [...prev, { role: 'user', text }]);
    setInput('');

    try {
      const result = await runOrchestrator(text, { role });
      setMessages((prev) => [
        ...prev,
        {
          role: 'agent',
          text: result.reply,
          routedTo: result.routedTo,
          routeReason: result.routeReason,
          wrote: result.wrote,
          mode: result.mode,
          note: result.note,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: 'agent', text: err.message || 'Something went wrong', mode: 'error' },
      ]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div data-testid="page-chat" className="space-y-6">
      <header>
        <p className="text-sm font-medium text-teal-700">Day 4 · Orchestrator</p>
        <h1 data-testid="page-heading" className="mt-1 text-2xl font-semibold text-slate-900">
          Agents chat
        </h1>
        <p className="mt-2 text-slate-600">
          One inbox for staff. Orchestrator picks Menu Agent (questions) or Order Agent
          (create order) — not one giant prompt for everything.
        </p>
      </header>

      <div data-testid="chat-examples" className="flex flex-wrap gap-2">
        {EXAMPLES.map((ex) => (
          <button
            key={ex.text}
            type="button"
            data-testid="chat-example"
            data-label={ex.label}
            onClick={() => setInput(ex.text)}
            className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs text-slate-700 hover:border-teal-600"
          >
            {ex.label}: {ex.text}
          </button>
        ))}
      </div>

      <section className="rounded-xl border border-slate-200 bg-white flex flex-col min-h-[22rem]">
        <div data-testid="chat-messages" className="flex-1 space-y-3 overflow-y-auto p-4">
          {messages.map((msg, i) => (
            <div
              key={`${msg.role}-${i}`}
              data-testid="chat-message"
              data-role={msg.role}
              data-routed-to={msg.routedTo || ''}
              data-mode={msg.mode || ''}
              className={`max-w-[90%] rounded-lg px-3 py-2 text-sm ${
                msg.role === 'user'
                  ? 'ml-auto bg-teal-700 text-white'
                  : msg.role === 'system'
                    ? 'bg-slate-50 text-slate-600 border border-slate-100'
                    : 'bg-slate-100 text-slate-800'
              }`}
            >
              {msg.role === 'agent' && (
                <p
                  data-testid="chat-message-route"
                  className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-teal-800"
                >
                  orchestrator
                  {msg.routedTo ? ` → ${msg.routedTo}` : ' → clarify'}
                  {msg.wrote ? ' · wrote order' : ''}
                </p>
              )}
              <p data-testid="chat-message-text" className="whitespace-pre-wrap">
                {msg.text}
              </p>
              {msg.routeReason && (
                <p className="mt-1 text-xs opacity-80">Why: {msg.routeReason}</p>
              )}
              {msg.note && (
                <p className="mt-1 text-xs text-amber-800">{msg.note}</p>
              )}
            </div>
          ))}
        </div>

        <form
          onSubmit={onSend}
          className="border-t border-slate-100 p-3 flex flex-wrap gap-2"
        >
          <input
            data-testid="chat-input"
            className="min-w-0 flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about the menu or place a table order…"
            disabled={busy}
          />
          <button
            type="submit"
            data-testid="chat-send"
            disabled={busy}
            className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
          >
            {busy ? 'Routing…' : 'Send'}
          </button>
        </form>
      </section>

      <p className="text-sm text-slate-500">
        Orders created here also show on{' '}
        <Link to="/orders" className="text-teal-700 hover:underline">
          Orders
        </Link>
        .
      </p>

      <section className="rounded-xl border border-dashed border-slate-300 bg-white p-4 text-sm text-slate-600">
        <p className="font-medium text-slate-800">Today you learn (Day 4)</p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>Orchestrator = traffic cop (does not cook food or invent dishes)</li>
          <li>Menu questions → Menu Agent · “Table N: …” → Order Agent</li>
          <li>Specialists stay small and testable instead of one mega-prompt</li>
        </ul>
      </section>
    </div>
  );
}
