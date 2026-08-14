import { test, expect } from '../fixtures/app';
import { APP_PAGES } from '../pages/AppNav';

/**
 * Scenario 1 — every page in the shell renders for the Owner role.
 */
test.describe('Navigation', () => {
  test('every nav link opens its page with the expected heading', async ({ app, page }) => {
    await app.nav.open('/');

    for (const entry of APP_PAGES) {
      await app.nav.goTo(entry.key);

      await expect(page.getByTestId(entry.rootTestId), `${entry.key} page should render`).toBeVisible();
      await expect(page.getByTestId('page-heading')).toHaveText(entry.heading);
      await expect(page.getByTestId('page-error')).toHaveCount(0);
    }
  });

  test('deep links load directly without going through Home', async ({ app, page }) => {
    for (const entry of APP_PAGES) {
      await page.goto(entry.path);
      await expect(page.getByTestId(entry.rootTestId)).toBeVisible();
    }
  });

  test('active nav link reflects the current page', async ({ app, page }) => {
    await app.nav.open('/');
    await app.nav.goTo('billing');

    await expect(app.nav.link('billing')).toHaveClass(/bg-teal-700/);
    await expect(app.nav.link('menu')).not.toHaveClass(/bg-teal-700/);
  });

  test('role permissions gate the owner-only pages', async ({ app, page }) => {
    await app.nav.open('/');
    await app.nav.setRole('kitchen');

    await app.nav.goTo('insights');
    await expect(app.insights.locked).toBeVisible();

    await app.nav.goTo('billing');
    await expect(app.billing.locked).toBeVisible();

    await app.nav.setRole('owner');
    await expect(app.billing.root).toBeVisible();
  });
});
