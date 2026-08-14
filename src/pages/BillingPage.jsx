import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useRole } from '../auth/RoleContext.jsx';
import { listOrders } from '../services/orderService.js';
import {
  markOrderPaid,
  markOrderUnpaid,
  summarizePayments,
  PAYMENT_METHODS,
  GST_CONFIG,
} from '../services/paymentService.js';
import { runPaymentAgent } from '../agents/paymentAgent.js';
import { isToday } from '../services/insightsService.js';
import { printCustomerBill } from '../utils/printBill.js';

export default function BillingPage() {
  const { canViewBilling, canManagePayments, label } = useRole();
  const [orders, setOrders] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [methodById, setMethodById] = useState({});
  const [agentMessage, setAgentMessage] = useState('Table 6 paid by UPI');
  const [agentReply, setAgentReply] = useState(null);
  const [asking, setAsking] = useState(false);

  async function refresh() {
    setLoading(true);
    setError('');
    try {
      const list = await listOrders();
      const today = list.filter(isToday);
      setOrders(today);
      setSummary(summarizePayments(list));
    } catch (err) {
      setError(err.message || 'Failed to load bills');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (canViewBilling) refresh();
  }, [canViewBilling]);

  async function onMarkPaid(order) {
    if (!canManagePayments) return;
    setBusyId(order.id);
    setError('');
    try {
      await markOrderPaid(order.id, {
        method: methodById[order.id] || 'upi',
        paidAmount: order.total,
      });
      await refresh();
    } catch (err) {
      setError(err.message || 'Could not mark paid');
    } finally {
      setBusyId(null);
    }
  }

  async function onMarkUnpaid(order) {
    if (!canManagePayments) return;
    setBusyId(order.id);
    setError('');
    try {
      await markOrderUnpaid(order.id);
      await refresh();
    } catch (err) {
      setError(err.message || 'Could not clear payment');
    } finally {
      setBusyId(null);
    }
  }

  async function onAsk(e) {
    e.preventDefault();
    if (!canManagePayments) return;
    setAsking(true);
    setAgentReply(null);
    try {
      setAgentReply(await runPaymentAgent(agentMessage));
      await refresh();
    } catch (err) {
      setAgentReply({ reply: err.message, mode: 'error' });
    } finally {
      setAsking(false);
    }
  }

  if (!canViewBilling) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-6">
        <p className="text-sm font-medium text-amber-900">Payments</p>
        <h1 className="mt-1 text-2xl font-semibold text-slate-900">Billing locked</h1>
        <p className="mt-3 text-slate-700">
          You are <strong>{label}</strong>. Only Owner / Staff track bills. Kitchen uses the
          Orders board.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header>
        <p className="text-sm font-medium text-teal-700">Payments · no gateway · TN GST</p>
        <h1 className="mt-1 text-2xl font-semibold text-slate-900">Billing</h1>
        <p className="mt-2 text-slate-600">
          Practical flow: <strong>Print bill</strong> (still unpaid) → guest takes it to the
          counter → pay cash/UPI on scanner → counter <strong>Mark paid</strong>. Food GST is{' '}
          <strong>5%</strong> ({GST_CONFIG.state}: CGST 2.5% + SGST 2.5%).
        </p>
      </header>

      {error && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      )}

      {loading || !summary ? (
        <p className="text-sm text-slate-500">Loading bills…</p>
      ) : (
        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[
            { label: 'Food (ex-GST)', value: `₹${summary.foodSubtotal}` },
            { label: 'CGST 2.5%', value: `₹${summary.cgstTotal}` },
            { label: 'SGST 2.5%', value: `₹${summary.sgstTotal}` },
            { label: 'Billed (incl. GST)', value: `₹${summary.billed}` },
            { label: 'Collected', value: `₹${summary.collected}` },
            { label: 'Unpaid due', value: `₹${summary.unpaidTotal}` },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-xl border border-slate-200 bg-white px-4 py-3"
            >
              <p className="text-xs uppercase tracking-wide text-slate-500">{stat.label}</p>
              <p className="mt-1 text-lg font-semibold text-slate-900">{stat.value}</p>
            </div>
          ))}
        </section>
      )}

      {summary && (
        <p className="text-sm text-slate-600">
          {summary.paidCount} paid · {summary.unpaidCount} open · by method — cash ₹
          {summary.byMethod.cash} · UPI ₹{summary.byMethod.upi} · card ₹{summary.byMethod.card} ·
          credit ₹{summary.byMethod.credit}
        </p>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <h2 className="font-semibold text-slate-900">Today’s bills</h2>
        <p className="mt-1 text-sm text-slate-500">
          From <Link to="/orders" className="text-teal-700 hover:underline">Orders</Link>. Print
          first for the customer; mark paid only after the counter collects money.
        </p>

        {loading ? null : orders.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">No orders today yet.</p>
        ) : (
          <ul className="mt-4 divide-y divide-slate-100">
            {orders.map((order) => {
              const paid = order.paymentStatus === 'paid';
              return (
                <li
                  key={order.id}
                  className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="font-medium text-slate-900">
                      Table {order.tableNumber}{' '}
                      <span
                        className={`ml-1 rounded px-1.5 py-0.5 text-xs font-medium ${
                          paid
                            ? 'bg-emerald-50 text-emerald-800'
                            : order.paymentStatus === 'partial'
                              ? 'bg-amber-50 text-amber-800'
                              : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {order.paymentStatus}
                        {order.paymentMethod ? ` · ${order.paymentMethod}` : ''}
                      </span>
                    </p>
                    <p className="text-sm text-slate-600">
                      {order.items.map((i) => `${i.qty}× ${i.name}`).join(', ')}
                    </p>
                    <p className="text-sm text-slate-500">
                      Food ₹{order.subtotal} + CGST ₹{order.cgst} + SGST ₹{order.sgst} ={' '}
                      <strong className="text-slate-800">₹{order.total}</strong> · kitchen:{' '}
                      {order.status}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => printCustomerBill(order)}
                      className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-800 hover:bg-slate-50"
                    >
                      {paid ? 'Print receipt' : 'Print bill'}
                    </button>
                    {canManagePayments && !paid && (
                      <>
                        <select
                          value={methodById[order.id] || 'upi'}
                          onChange={(e) =>
                            setMethodById((prev) => ({
                              ...prev,
                              [order.id]: e.target.value,
                            }))
                          }
                          className="rounded-md border border-slate-300 px-2 py-1.5 text-sm"
                        >
                          {PAYMENT_METHODS.map((m) => (
                            <option key={m} value={m}>
                              {m}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={busyId === order.id}
                          onClick={() => onMarkPaid(order)}
                          className="rounded-md bg-teal-700 px-3 py-1.5 text-sm text-white hover:bg-teal-800 disabled:opacity-50"
                        >
                          Mark paid
                        </button>
                      </>
                    )}
                    {canManagePayments && paid && (
                      <button
                        type="button"
                        disabled={busyId === order.id}
                        onClick={() => onMarkUnpaid(order)}
                        className="rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                      >
                        Mark unpaid
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {canManagePayments && (
        <section className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4">
          <h2 className="font-semibold text-slate-900">Payment Agent</h2>
          <p className="mt-1 text-sm text-slate-500">
            Examples: “Table 6 paid by UPI” · “bill for table 4” · “show unpaid bills”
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
              className="rounded-md bg-slate-900 px-4 py-2 text-sm text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {asking ? '…' : 'Ask'}
            </button>
          </form>
          {agentReply && (
            <p className="mt-3 whitespace-pre-wrap rounded-lg bg-white px-3 py-2 text-sm text-slate-800 border border-slate-200">
              {agentReply.reply}
              {agentReply.mode && (
                <span className="mt-1 block text-xs text-slate-400">mode: {agentReply.mode}</span>
              )}
            </p>
          )}
        </section>
      )}
    </div>
  );
}
