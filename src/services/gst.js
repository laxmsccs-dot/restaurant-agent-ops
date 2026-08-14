/**
 * Restaurant GST for a standalone eatery (intra-state Tamil Nadu / India).
 * Food GST 5% = CGST 2.5% + SGST 2.5% (rates are national; split applies in-state).
 */

export const GST_CONFIG = {
  label: 'Restaurant food (standalone)',
  state: 'Tamil Nadu',
  totalRate: 0.05,
  cgstRate: 0.025,
  sgstRate: 0.025,
};

export function roundMoney(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

/** @param {number} foodSubtotal item prices × qty (before tax) */
export function computeGst(foodSubtotal) {
  const subtotal = roundMoney(foodSubtotal);
  const cgst = roundMoney(subtotal * GST_CONFIG.cgstRate);
  const sgst = roundMoney(subtotal * GST_CONFIG.sgstRate);
  const gst = roundMoney(cgst + sgst);
  const total = roundMoney(subtotal + gst);
  return { subtotal, cgst, sgst, gst, total };
}

export function formatGstBreakdown({ subtotal, cgst, sgst, total }) {
  return `Food ₹${subtotal} + CGST 2.5% ₹${cgst} + SGST 2.5% ₹${sgst} = ₹${total}`;
}
