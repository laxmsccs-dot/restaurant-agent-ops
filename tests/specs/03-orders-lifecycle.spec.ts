import { test, expect } from '../fixtures/app';
import { NEW_DISH, SEEDED_DISHES } from '../data/testData';

const TABLE = 7;

/**
 * Scenario 3 — order a dish added today plus an existing dish, then work the
 * ticket through every action on the board.
 *
 * Money check: thali ₹200 + dosa ₹80 = ₹280 food, +2.5% CGST ₹7, +2.5% SGST ₹7
 * = ₹294 payable.
 */
const FOOD_SUBTOTAL = NEW_DISH.price + SEEDED_DISHES.masalaDosa.price; // 280
const PAYABLE = 294;

test.describe('Orders · board lifecycle', () => {
  test.beforeEach(async ({ app }) => {
    await app.menu.open();
    await app.menu.addDish(NEW_DISH);
  });

  test('a new dish is orderable alongside an existing one', async ({ app }) => {
    await app.orders.open();
    await app.orders.createOrder(TABLE, [
      { dish: NEW_DISH.name, qty: 1 },
      { dish: SEEDED_DISHES.masalaDosa.name, qty: 1 },
    ]);

    const card = app.orders.card(TABLE);
    await expect(card.getByTestId('order-card-items')).toContainText(`1× ${NEW_DISH.name}`);
    await expect(card.getByTestId('order-card-items')).toContainText(
      `1× ${SEEDED_DISHES.masalaDosa.name}`,
    );
    expect(await app.orders.totalOf(TABLE)).toBe(PAYABLE);
    await expect(card.getByTestId('order-card-total')).toContainText(`food ₹${FOOD_SUBTOTAL}`);
    expect(await app.orders.statusOf(TABLE)).toBe('new');
    expect(await app.orders.columnCount('new')).toBe(1);
  });

  test('items can be added and cancelled while the order is open', async ({ app }) => {
    await app.orders.open();
    await app.orders.createOrder(TABLE, [
      { dish: NEW_DISH.name, qty: 1 },
      { dish: SEEDED_DISHES.masalaDosa.name, qty: 1 },
    ]);

    await app.orders.openEditItems(TABLE);
    await app.orders.addToEditingOrder(SEEDED_DISHES.filterCoffee.name, 2);
    // +2 × ₹40 = ₹360 food → ₹378 payable
    expect(await app.orders.totalOf(TABLE)).toBe(378);

    await app.orders.cancelEditingLine(SEEDED_DISHES.filterCoffee.name);
    expect(await app.orders.totalOf(TABLE)).toBe(PAYABLE);

    await app.orders.closeEditPanel();
  });

  test('the ticket advances new → preparing → ready → served', async ({ app }) => {
    await app.orders.open();
    await app.orders.createOrder(TABLE, [
      { dish: NEW_DISH.name, qty: 1 },
      { dish: SEEDED_DISHES.masalaDosa.name, qty: 1 },
    ]);

    await app.orders.advance(TABLE, 'preparing');
    expect(await app.orders.columnCount('new')).toBe(0);
    expect(await app.orders.columnCount('preparing')).toBe(1);

    await app.orders.advance(TABLE, 'ready');
    await app.orders.advance(TABLE, 'served');
    expect(await app.orders.columnCount('served')).toBe(1);

    // Served is the end of the line: no further advance, no item edits.
    await expect(app.orders.card(TABLE).getByTestId('order-card-advance')).toHaveCount(0);
    await expect(app.orders.card(TABLE).getByTestId('order-card-edit')).toHaveCount(0);
    await expect(app.orders.card(TABLE).getByTestId('order-card-payment')).toContainText('unpaid');
  });

  test('an order can be deleted from the board', async ({ app }) => {
    await app.orders.open();
    await app.orders.createOrder(TABLE, [{ dish: NEW_DISH.name, qty: 1 }]);

    await app.orders.deleteOrder(TABLE);
    expect(await app.orders.columnCount('new')).toBe(0);
  });

  test('the Order Agent adds to an existing table', async ({ app }) => {
    await app.orders.open();
    await app.orders.createOrder(TABLE, [{ dish: SEEDED_DISHES.masalaDosa.name, qty: 1 }]);

    const reply = await app.orders.askAgent(
      `Table ${TABLE} add 1 ${SEEDED_DISHES.filterCoffee.name}`,
    );
    expect(reply).toContain(SEEDED_DISHES.filterCoffee.name);

    await expect(app.orders.card(TABLE).getByTestId('order-card-items')).toContainText(
      `1× ${SEEDED_DISHES.filterCoffee.name}`,
    );
    // ₹80 + ₹40 = ₹120 food → ₹126 payable
    expect(await app.orders.totalOf(TABLE)).toBe(126);
  });
});
