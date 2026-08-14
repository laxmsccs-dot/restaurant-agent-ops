import { test as base, expect, type Page } from '@playwright/test';
import { AppNav, type RoleValue } from '../pages/AppNav';
import { MenuPageObject } from '../pages/MenuPageObject';
import { OrdersPageObject } from '../pages/OrdersPageObject';
import { BillingPageObject } from '../pages/BillingPageObject';
import { ChatPageObject } from '../pages/ChatPageObject';
import { InsightsPageObject } from '../pages/InsightsPageObject';

export class App {
  readonly nav: AppNav;
  readonly menu: MenuPageObject;
  readonly orders: OrdersPageObject;
  readonly billing: BillingPageObject;
  readonly chat: ChatPageObject;
  readonly insights: InsightsPageObject;

  constructor(readonly page: Page) {
    this.nav = new AppNav(page);
    this.menu = new MenuPageObject(page);
    this.orders = new OrdersPageObject(page);
    this.billing = new BillingPageObject(page);
    this.chat = new ChatPageObject(page);
    this.insights = new InsightsPageObject(page);
  }

  /** How many times the app asked the browser to print. */
  async printCount(): Promise<number> {
    return this.page.evaluate(() => (window as unknown as { __printCalls?: number }).__printCalls ?? 0);
  }
}

type AppFixtures = {
  /** Role seeded into localStorage before the app boots. Override per spec. */
  role: RoleValue;
  app: App;
};

export const test = base.extend<AppFixtures>({
  role: ['owner', { option: true }],

  page: async ({ page, role }, use) => {
    // Roles live in localStorage, so seed before any app code runs.
    await page.addInitScript((seededRole) => {
      try {
        window.localStorage.setItem('rao_role', seededRole as string);
      } catch {
        // Opaque origin (about:blank) — the app has not booted yet anyway.
      }
    }, role);

    // window.print() blocks on a native dialog, so count calls instead. The
    // bill renders in a child iframe, hence reporting to the top window.
    await page.addInitScript(() => {
      const counterHost = (() => {
        try {
          return window.top ?? window;
        } catch {
          return window;
        }
      })() as unknown as { __printCalls?: number };
      window.print = () => {
        counterHost.__printCalls = (counterHost.__printCalls ?? 0) + 1;
      };
    });

    // Delete and cancel-item flows use native confirm(); Playwright dismisses
    // dialogs by default, which would silently skip the action under test.
    page.on('dialog', (dialog) => dialog.accept());

    await use(page);
  },

  app: async ({ page }, use) => {
    await use(new App(page));
  },
});

export { expect };
