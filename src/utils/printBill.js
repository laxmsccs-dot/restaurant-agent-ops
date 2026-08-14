/**
 * Print a customer bill via a hidden iframe (no pop-up needed).
 * Flow: print unpaid bill → guest pays at counter → mark paid in Billing.
 */

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatWhen(value) {
  if (!value) return new Date().toLocaleString('en-IN');
  try {
    if (typeof value?.toDate === 'function') return value.toDate().toLocaleString('en-IN');
    if (typeof value?.seconds === 'number') {
      return new Date(value.seconds * 1000).toLocaleString('en-IN');
    }
    const d = new Date(value);
    if (!Number.isNaN(d.getTime())) return d.toLocaleString('en-IN');
  } catch {
    /* ignore */
  }
  return new Date().toLocaleString('en-IN');
}

function buildBillHtml(order) {
  const paid = order.paymentStatus === 'paid';
  const rows = (order.items || [])
    .map(
      (item) => `
      <tr>
        <td>${escapeHtml(item.name)}</td>
        <td class="num">${escapeHtml(item.qty)}</td>
        <td class="num">₹${escapeHtml(item.price)}</td>
        <td class="num">₹${escapeHtml((Number(item.price) || 0) * (Number(item.qty) || 1))}</td>
      </tr>`,
    )
    .join('');

  const statusLabel = paid
    ? `PAID${order.paymentMethod ? ` · ${String(order.paymentMethod).toUpperCase()}` : ''}`
    : 'UNPAID — PLEASE PAY AT COUNTER';

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Bill · Table ${escapeHtml(order.tableNumber)}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: "Segoe UI", Tahoma, sans-serif;
      color: #111;
      margin: 0;
      padding: 16px;
      max-width: 360px;
    }
    h1 { font-size: 18px; margin: 0 0 4px; text-align: center; }
    .sub { text-align: center; font-size: 12px; color: #444; margin-bottom: 12px; }
    .meta { font-size: 13px; margin-bottom: 10px; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th, td { padding: 4px 0; text-align: left; vertical-align: top; }
    th { border-bottom: 1px solid #333; font-size: 11px; text-transform: uppercase; }
    td.num, th.num { text-align: right; }
    .totals { margin-top: 10px; font-size: 13px; }
    .totals div { display: flex; justify-content: space-between; padding: 2px 0; }
    .grand { font-weight: 700; font-size: 15px; border-top: 1px dashed #333; margin-top: 6px; padding-top: 6px; }
    .badge {
      margin-top: 14px;
      text-align: center;
      font-weight: 700;
      font-size: 13px;
      border: 2px solid #111;
      padding: 8px;
    }
    .note { margin-top: 10px; font-size: 11px; color: #444; text-align: center; }
  </style>
</head>
<body>
  <h1>Restaurant Agent Ops</h1>
  <p class="sub">Customer bill · Tamil Nadu · GST 5% (CGST 2.5% + SGST 2.5%)</p>
  <div class="meta">
    <div><strong>Table:</strong> ${escapeHtml(order.tableNumber)}</div>
    <div><strong>Bill #:</strong> ${escapeHtml(String(order.id).slice(0, 8))}</div>
    <div><strong>Time:</strong> ${escapeHtml(formatWhen(order.createdAt))}</div>
  </div>
  <table>
    <thead>
      <tr>
        <th>Item</th>
        <th class="num">Qty</th>
        <th class="num">Rate</th>
        <th class="num">Amt</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>
  <div class="totals">
    <div><span>Food total</span><span>₹${escapeHtml(order.subtotal)}</span></div>
    <div><span>CGST @ 2.5%</span><span>₹${escapeHtml(order.cgst)}</span></div>
    <div><span>SGST @ 2.5%</span><span>₹${escapeHtml(order.sgst)}</span></div>
    <div class="grand"><span>Total payable</span><span>₹${escapeHtml(order.total)}</span></div>
  </div>
  <div class="badge">${escapeHtml(statusLabel)}</div>
  <p class="note">
    ${
      paid
        ? 'Thank you. Keep this as your receipt.'
        : 'Take this bill to the counter. Pay by cash / UPI. Staff will mark paid in Billing.'
    }
  </p>
</body>
</html>`;
}

export function printCustomerBill(order) {
  if (!order) return;

  const html = buildBillHtml(order);

  // Hidden iframe — no pop-up permission required
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.cssText =
    'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;';
  document.body.appendChild(iframe);

  const frameWindow = iframe.contentWindow;
  const frameDoc = frameWindow?.document;
  if (!frameWindow || !frameDoc) {
    document.body.removeChild(iframe);
    window.alert('Could not prepare the bill for printing. Try another browser.');
    return;
  }

  frameDoc.open();
  frameDoc.write(html);
  frameDoc.close();

  const cleanup = () => {
    if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
  };

  // Give the frame a moment to render, then open the system print dialog
  window.setTimeout(() => {
    try {
      frameWindow.focus();
      frameWindow.print();
    } catch {
      window.alert('Print was blocked. Check browser print permissions and try again.');
    }
    window.setTimeout(cleanup, 1500);
  }, 250);
}
