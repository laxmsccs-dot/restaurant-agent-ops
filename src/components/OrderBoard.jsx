import { ORDER_STATUSES, nextStatus, canEditOrderItems } from '../services/orderService.js';

/**
 * Kitchen-style columns by status.
 */
export default function OrderBoard({
  orders,
  canUpdateStatus,
  onAdvance,
  onDelete,
  canDelete,
  canEditItems,
  onEditItems,
  editingId,
}) {
  return (
    <div data-testid="order-board" className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
      {ORDER_STATUSES.map((status) => {
        const column = orders.filter((o) => o.status === status);
        return (
          <div
            key={status}
            data-testid="board-column"
            data-status={status}
            className="rounded-xl border border-slate-200 bg-slate-50/80 min-h-[12rem]"
          >
            <div className="border-b border-slate-200 px-3 py-2 flex items-center justify-between">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-700">
                {status}
              </h3>
              <span
                data-testid="board-column-count"
                data-count={column.length}
                className="text-xs text-slate-500"
              >
                {column.length}
              </span>
            </div>
            <ul className="space-y-2 p-2">
              {column.length === 0 && (
                <li className="px-2 py-4 text-xs text-slate-400">Empty</li>
              )}
              {column.map((order) => (
                <li
                  key={order.id}
                  data-testid="order-card"
                  data-order-id={order.id}
                  data-table={order.tableNumber}
                  data-status={order.status}
                  data-payment-status={order.paymentStatus}
                  className={`rounded-lg border bg-white p-3 text-sm shadow-sm ${
                    editingId === order.id
                      ? 'border-teal-500 ring-1 ring-teal-200'
                      : 'border-slate-200'
                  }`}
                >
                  <p data-testid="order-card-table" className="font-medium text-slate-900">
                    Table {order.tableNumber}
                    {order.paymentStatus === 'paid' && (
                      <span
                        data-testid="order-card-payment"
                        className="ml-1 text-xs font-normal text-emerald-700"
                      >
                        · paid{order.paymentMethod ? ` ${order.paymentMethod}` : ''}
                      </span>
                    )}
                    {order.paymentStatus === 'unpaid' && order.status === 'served' && (
                      <span
                        data-testid="order-card-payment"
                        className="ml-1 text-xs font-normal text-amber-700"
                      >
                        · unpaid
                      </span>
                    )}
                  </p>
                  <p data-testid="order-card-items" className="mt-1 text-slate-600">
                    {order.items.map((i) => `${i.qty}× ${i.name}`).join(', ')}
                  </p>
                  <p
                    data-testid="order-card-total"
                    data-total={order.total}
                    className="text-xs text-slate-500"
                  >
                    ₹{order.total}
                    {order.subtotal != null && order.subtotal !== order.total
                      ? ` (food ₹${order.subtotal} + GST)`
                      : ''}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {canEditItems && canEditOrderItems(order) && (
                      <button
                        type="button"
                        data-testid="order-card-edit"
                        onClick={() => onEditItems(order)}
                        className="rounded border border-slate-300 px-2 py-1 text-xs text-slate-700 hover:bg-slate-50"
                      >
                        Edit items
                      </button>
                    )}
                    {canUpdateStatus && nextStatus(order.status) && (
                      <button
                        type="button"
                        data-testid="order-card-advance"
                        data-next-status={nextStatus(order.status)}
                        onClick={() => onAdvance(order)}
                        className="rounded border border-teal-200 px-2 py-1 text-xs text-teal-800 hover:bg-teal-50"
                      >
                        → {nextStatus(order.status)}
                      </button>
                    )}
                    {canDelete && (
                      <button
                        type="button"
                        data-testid="order-card-delete"
                        onClick={() => onDelete(order.id)}
                        className="rounded border border-red-200 px-2 py-1 text-xs text-red-700 hover:bg-red-50"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
