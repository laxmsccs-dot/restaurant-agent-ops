import { test, expect } from '../fixtures/app';
import { SEEDED_DISHES } from '../data/testData';

const TABLE = 3;

/**
 * Scenario 4 — the counter flow: print the bill, collect money outside the app,
 * then mark it paid.
 *
 * Money check: 2 × dosa ₹80 + 1 × coffee ₹40 = ₹200 food, CGST ₹5, SGST ₹5
 * = ₹210 payable.
 */
const FOOD = 200;
const CGST = 5;
const SGST = 5;
const PAYABLE = 210;

test.describe('Billing · mark as paid', () => {
  test.beforeEach(async ({ app }) => {
    await app.orders.open();
    await app.orders.createOrder(TABLE, [
      { dish: SEEDED_DISHES.masalaDosa.name, qty: 2 },
      { dish: SEEDED_DISHES.filterCoffee.name, qty: 1 },
    ]);
  });

  test('a new order arrives on Billing as an unpaid GST bill', async ({ app }) => {
    await app.billing.open();

    expect(await app.billing.statusOf(TABLE)).toBe('unpaid');
    expect(await app.billing.totalOf(TABLE)).toBe(PAYABLE);
    expect(await app.billing.taxBreakdownOf(TABLE)).toEqual({
      subtotal: FOOD,
      cgst: CGST,
      sgst: SGST,
    });

    expect(await app.billing.stat('stat-food')).toBe(FOOD);
    expect(await app.billing.stat('stat-cgst')).toBe(CGST);
    expect(await app.billing.stat('stat-sgst')).toBe(SGST);
    expect(await app.billing.stat('stat-billed')).toBe(PAYABLE);
    expect(await app.billing.stat('stat-collected')).toBe(0);
    expect(await app.billing.stat('stat-unpaid')).toBe(PAYABLE);
  });

  test('the printed bill shows the GST breakdown and an unpaid notice', async ({ app }) => {
    await app.billing.open();

    const bill = await app.billing.printBill(TABLE);
    await expect(bill.locator('body')).toContainText(`Table:`);
    await expect(bill.locator('body')).toContainText(SEEDED_DISHES.masalaDosa.name);
    await expect(bill.locator('.totals')).toContainText(`₹${FOOD}`);
    await expect(bill.locator('.totals')).toContainText('CGST @ 2.5%');
    await expect(bill.locator('.totals')).toContainText('SGST @ 2.5%');
    await expect(bill.locator('.grand')).toContainText(`₹${PAYABLE}`);
    await expect(bill.locator('.badge')).toContainText('UNPAID');

    // The app renders the iframe first and fires print() on a short timer, so
    // poll rather than sampling the counter once.
    await expect.poll(() => app.printCount()).toBeGreaterThan(0);
  });

  test('marking paid by UPI moves the money into Collected', async ({ app }) => {
    await app.billing.open();
    await app.billing.markPaid(TABLE, 'upi');

    await expect(app.billing.row(TABLE).getByTestId('bill-status')).toContainText('paid · upi');
    expect(await app.billing.stat('stat-collected')).toBe(PAYABLE);
    expect(await app.billing.stat('stat-unpaid')).toBe(0);
    await expect(app.billing.counts).toHaveAttribute('data-paid-count', '1');
    await expect(app.billing.counts).toHaveAttribute('data-unpaid-count', '0');
    await expect(app.billing.counts).toContainText(`UPI ₹${PAYABLE}`);
  });

  test('payment status is visible back on the order board', async ({ app }) => {
    await app.billing.open();
    await app.billing.markPaid(TABLE, 'cash');

    await app.orders.open();
    await expect(app.orders.card(TABLE)).toHaveAttribute('data-payment-status', 'paid');
    await expect(app.orders.card(TABLE).getByTestId('order-card-payment')).toContainText(
      'paid cash',
    );
  });

  test('a wrongly settled bill can be reopened', async ({ app }) => {
    await app.billing.open();
    await app.billing.markPaid(TABLE, 'card');
    await app.billing.markUnpaid(TABLE);

    expect(await app.billing.stat('stat-collected')).toBe(0);
    expect(await app.billing.stat('stat-unpaid')).toBe(PAYABLE);
  });

  test('the Payment Agent settles a table by name', async ({ app }) => {
    await app.billing.open();

    const reply = await app.billing.askAgent(`Table ${TABLE} paid by UPI`);
    expect(reply).toContain(`Table ${TABLE}`);
    expect(await app.billing.statusOf(TABLE)).toBe('paid');
    expect(await app.billing.stat('stat-collected')).toBe(PAYABLE);
  });
});
