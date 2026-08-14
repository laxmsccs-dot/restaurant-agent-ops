import { test, expect } from '../fixtures/app';
import { NEW_DISH, SEEDED_DISHES } from '../data/testData';

/**
 * Scenario 2 — Owner adds today's dish and it shows up everywhere it should.
 */
test.describe('Menu · add dish', () => {
  test('seeded menu is the expected starting point', async ({ app }) => {
    await app.menu.open();

    expect(await app.menu.countFromHeading()).toBe(4);
    const names = await app.menu.dishNames();
    expect(names).toEqual([
      SEEDED_DISHES.chickenBiryani.name,
      SEEDED_DISHES.filterCoffee.name,
      SEEDED_DISHES.masalaDosa.name,
      SEEDED_DISHES.paneerButterMasala.name,
    ]);
  });

  test('a new dish is saved with its price, category and diet flag', async ({ app }) => {
    await app.menu.open();
    await app.menu.addDish(NEW_DISH);

    const row = app.menu.row(NEW_DISH.name);
    await expect(row).toHaveAttribute('data-price', String(NEW_DISH.price));
    await expect(row.getByTestId('dish-row-name')).toContainText(`₹${NEW_DISH.price}`);
    await expect(row.getByTestId('dish-row-meta')).toContainText(NEW_DISH.category);
    await expect(row.getByTestId('dish-row-meta')).toContainText('veg');
    await expect(row.getByTestId('dish-row-meta')).not.toContainText('unavailable');
    expect(await app.menu.countFromHeading()).toBe(5);
  });

  test('the new dish survives a reload and reaches the Menu Agent', async ({ app }) => {
    await app.menu.open();
    await app.menu.addDish(NEW_DISH);

    await app.page.reload();
    await expect(app.menu.row(NEW_DISH.name)).toBeVisible();

    const reply = await app.menu.askAgent("What's vegetarian?");
    expect(reply).toContain(NEW_DISH.name);
    expect(reply).not.toContain(SEEDED_DISHES.chickenBiryani.name);
  });

  test('a dish can be removed again', async ({ app }) => {
    await app.menu.open();
    await app.menu.addDish(NEW_DISH);

    await app.menu.deleteDish(NEW_DISH.name);
    expect(await app.menu.countFromHeading()).toBe(4);
  });

  test('staff cannot edit the menu', async ({ app }) => {
    await app.nav.open('/menu');
    await app.nav.setRole('staff');

    await expect(app.menu.submitButton).toHaveCount(0);
    await expect(app.menu.root).toContainText('Only the Owner can add or edit dishes');
  });
});
