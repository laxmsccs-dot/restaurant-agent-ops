/**
 * Parse payment / billing messages (client copy — keep in sync with server/paymentParse.js).
 * No gateway: mark paid / unpaid / show bill.
 */

function extractTable(q) {
  const m = q.match(/table\s*(\d+)/);
  return m ? Number(m[1]) : null;
}

function extractMethod(q) {
  if (/\bupi\b/.test(q)) return 'upi';
  if (/\bcash\b/.test(q)) return 'cash';
  if (/\bcard\b|\bswipe\b/.test(q)) return 'card';
  if (/\bcredit\b|\blater\b/.test(q)) return 'credit';
  return null;
}

function extractAmount(q) {
  // Require currency cue so "Table 6" does not become amount 6
  const m = q.match(
    /(?:₹|rs\.?|rupees?)\s*(\d+(?:\.\d+)?)|(?:paid|pay|amount|partial)\s+(\d+(?:\.\d+)?)/,
  );
  if (!m) return null;
  const n = Number(m[1] || m[2]);
  return Number.isFinite(n) ? n : null;
}

export function parsePaymentMessage(message) {
  const q = String(message || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');

  if (!q) {
    return {
      action: null,
      reply: 'Try: “Table 6 paid by UPI”, “bill for table 4”, or “show unpaid bills”.',
    };
  }

  const tableNumber = extractTable(q);
  const method = extractMethod(q);
  const paidAmount = extractAmount(q);

  if (
    /\b(unpaid bills?|open bills?|pending (bills?|payments?)|who (hasn'?t|has not) paid|show unpaid)\b/.test(
      q,
    )
  ) {
    return {
      action: 'list_unpaid',
      reply: 'Listing unpaid bills…',
    };
  }

  if (/\b(collected|collections?|how much (did we )?(collect|take)|payments? today)\b/.test(q)) {
    return {
      action: 'summary',
      reply: 'Summarizing today’s collections…',
    };
  }

  if (
    tableNumber &&
    /\b(unpaid|not paid|clear payment|reset payment|mark unpaid)\b/.test(q)
  ) {
    return {
      action: 'unpaid',
      tableNumber,
      reply: `Clearing payment for Table ${tableNumber}…`,
    };
  }

  if (
    tableNumber &&
    /\b(paid|pay|payment|collect|settled|received)\b/.test(q)
  ) {
    return {
      action: 'paid',
      tableNumber,
      method: method || 'cash',
      paidAmount,
      reply: `Recording payment for Table ${tableNumber}${
        method ? ` (${method})` : ''
      }…`,
    };
  }

  if (tableNumber && /\b(bill|total|amount|how much|balance)\b/.test(q)) {
    return {
      action: 'bill',
      tableNumber,
      reply: `Looking up bill for Table ${tableNumber}…`,
    };
  }

  if (tableNumber && method && /\b(mark|record)\b/.test(q)) {
    return {
      action: 'paid',
      tableNumber,
      method,
      paidAmount,
      reply: `Recording ${method} payment for Table ${tableNumber}…`,
    };
  }

  return {
    action: null,
    reply:
      'Try: “Table 6 paid by UPI”, “bill for table 4”, “show unpaid bills”, or “how much collected today?”.',
  };
}
