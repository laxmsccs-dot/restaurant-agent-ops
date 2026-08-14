import { expect, type Locator, type Page } from '@playwright/test';

export type RoleValue = 'owner' | 'staff' | 'kitchen';

/** Every navigable page, with the marker and heading it must render. */
export const APP_PAGES = [
  { key: 'home', navTestId: 'nav-home', path: '/', rootTestId: 'page-home', heading: 'Restaurant operations with AI agents' },
  { key: 'menu', navTestId: 'nav-menu', path: '/menu', rootTestId: 'page-menu', heading: 'Menu' },
  { key: 'orders', navTestId: 'nav-orders', path: '/orders', rootTestId: 'page-orders', heading: 'Orders' },
  { key: 'billing', navTestId: 'nav-billing', path: '/billing', rootTestId: 'page-billing', heading: 'Billing' },
  { key: 'stock', navTestId: 'nav-stock', path: '/stock', rootTestId: 'page-stock', heading: 'Stock' },
  { key: 'chat', navTestId: 'nav-chat', path: '/chat', rootTestId: 'page-chat', heading: 'Agents chat' },
  { key: 'insights', navTestId: 'nav-insights', path: '/insights', rootTestId: 'page-insights', heading: 'Insights' },
] as const;

export type AppPageKey = (typeof APP_PAGES)[number]['key'];

export class AppNav {
  readonly roleSelect: Locator;
  readonly shell: Locator;

  constructor(private readonly page: Page) {
    this.roleSelect = page.getByTestId('role-select');
    this.shell = page.getByTestId('app-shell');
  }

  link(key: AppPageKey): Locator {
    const entry = APP_PAGES.find((p) => p.key === key)!;
    return this.page.getByTestId(entry.navTestId);
  }

  async open(path = '/'): Promise<void> {
    await this.page.goto(path);
    await this.assertIsolatedStorage();
  }

  async goTo(key: AppPageKey): Promise<void> {
    const entry = APP_PAGES.find((p) => p.key === key)!;
    await this.link(key).click();
    await expect(this.page).toHaveURL(new RegExp(`${entry.path === '/' ? '/$' : entry.path}`));
  }

  async setRole(role: RoleValue): Promise<void> {
    await this.roleSelect.selectOption(role);
  }

  /**
   * Guard rail: the suite is only safe against the localStorage build. If a
   * Firestore-configured build slips in, fail loudly instead of writing test
   * orders into the live project.
   */
  async assertIsolatedStorage(): Promise<void> {
    await expect(
      this.shell,
      'Suite must run against a test build (no VITE_FIREBASE_* keys) so it cannot write to real Firestore',
    ).toHaveAttribute('data-storage-mode', 'local');
  }
}
