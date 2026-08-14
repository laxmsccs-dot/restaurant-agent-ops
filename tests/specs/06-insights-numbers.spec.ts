import { test, expect } from '../fixtures/app';
import { SEEDED_DISHES } from '../data/testData';

/**
 * Scenario 6 — the owner dashboard must agree with the orders that were placed.
 *
 * Two orders today:
 *   Table 1 — 3 × dosa ₹80 + 1 × coffee ₹40 = ₹280 food → ₹294 payable
 *   Table 2 — 2 × biryani ₹220             = ₹440 food → ₹462 payable
 * Totals: 6 items, ₹756 order total (GST inclusive).
 *
 * Quantities are deliberately distinct (3 / 2 / 1) so the ranking has no ties —
 * the app breaks ties by how recent the order is, which is not worth asserting.
 */
const TABLE_ONE_PAYABLE = 294;
const TABLE_TWO_PAYABLE = 462;
const ORDER_TOTAL = TABLE_ONE_PAYABLE + TABLE_TWO_PAYABLE; // 756

test.describe('Insights · sales numbers', () => {
  test.beforeEach(async ({ app }) => {
    await app.orders.open();
    await app.orders.createOrder(1, [
      { dish: SEEDED_DISHES.masalaDosa.name, qty: 3 },
      { dish: SEEDED_DISHES.filterCoffee.name, qty: 1 },
    ]);
    await app.orders.createOrder(2, [{ dish: SEEDED_DISHES.chickenBiryani.name, qty: 2 }]);
  });

  test('counts, revenue and ranking match the orders placed', async ({ app }) => {
    await app.insights.open();

    expect(await app.insights.stat('stat-orders')).toBe(2);
    expect(await app.insights.stat('stat-items')).toBe(6);
    // Order total is GST inclusive, matching what the guest pays.
    expect(await app.insights.stat('stat-order-total')).toBe(ORDER_TOTAL);

    // Ranked by quantity, and dish revenue is the food amount before GST.
    expect(await app.insights.rankedOrder()).toEqual([
      SEEDED_DISHES.masalaDosa.name,
      SEEDED_DISHES.chickenBiryani.name,
      SEEDED_DISHES.filterCoffee.name,
    ]);
    expect(await app.insights.ranked(SEEDED_DISHES.masalaDosa.name)).toEqual({
      qty: 3,
      revenue: 240,
    });
    expect(await app.insights.ranked(SEEDED_DISHES.chickenBiryani.name)).toEqual({
      qty: 2,
      revenue: 440,
    });
    await expect(app.insights.topDish).toHaveAttribute(
      'data-dish',
      SEEDED_DISHES.masalaDosa.name,
    );
  });

  test('nothing is collected until Billing settles a bill', async ({ app }) => {
    await app.insights.open();

    expect(await app.insights.stat('stat-collected')).toBe(0);
    await expect(app.insights.unpaidNotice).toHaveAttribute('data-value', String(ORDER_TOTAL));
  });

  test('collected updates after one bill is paid', async ({ app }) => {
    await app.billing.open();
    await app.billing.markPaid(1, 'upi');

    await app.insights.open();

    expect(await app.insights.stat('stat-collected')).toBe(TABLE_ONE_PAYABLE);
    expect(await app.insights.stat('stat-order-total')).toBe(ORDER_TOTAL);
    await expect(app.insights.unpaidNotice).toHaveAttribute(
      'data-value',
      String(TABLE_TWO_PAYABLE),
    );
  });

  test('the unpaid notice clears once every bill is settled', async ({ app }) => {
    await app.billing.open();
    await app.billing.markPaid(1, 'upi');
    await app.billing.markPaid(2, 'cash');

    await app.insights.open();

    expect(await app.insights.stat('stat-collected')).toBe(ORDER_TOTAL);
    await expect(app.insights.unpaidNotice).toHaveCount(0);
  });

  test('a cancelled order drops out of the numbers', async ({ app }) => {
    await app.orders.open();
    await app.orders.deleteOrder(2);

    await app.insights.open();

    expect(await app.insights.stat('stat-orders')).toBe(1);
    expect(await app.insights.stat('stat-items')).toBe(4);
    // Table 1 only: 3 dosa + 1 coffee
    expect(await app.insights.stat('stat-order-total')).toBe(TABLE_ONE_PAYABLE);
  });
});
