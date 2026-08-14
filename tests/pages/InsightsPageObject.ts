import { expect, type Locator, type Page } from '@playwright/test';

export type InsightsStat =
  | 'stat-orders'
  | 'stat-items'
  | 'stat-order-total'
  | 'stat-collected';

export class InsightsPageObject {
  readonly root: Locator;
  readonly locked: Locator;
  readonly summary: Locator;
  readonly topDish: Locator;
  readonly unpaidNotice: Locator;
  readonly refreshButton: Locator;

  constructor(private readonly page: Page) {
    this.root = page.getByTestId('page-insights');
    this.locked = page.getByTestId('insights-locked');
    this.summary = page.getByTestId('insights-summary');
    this.topDish = page.getByTestId('insights-top-dish');
    this.unpaidNotice = page.getByTestId('insights-unpaid');
    this.refreshButton = page.getByTestId('insights-refresh');
  }

  async open(): Promise<void> {
    await this.page.goto('/insights');
    await expect(this.root).toBeVisible();
    await expect(this.summary).toBeVisible();
  }

  async stat(name: InsightsStat): Promise<number> {
    return Number(await this.page.getByTestId(name).getAttribute('data-value'));
  }

  rankedRow(dish: string): Locator {
    return this.page.locator(`[data-testid="ranked-row"][data-dish="${dish}"]`);
  }

  async ranked(dish: string): Promise<{ qty: number; revenue: number }> {
    const row = this.rankedRow(dish);
    await expect(row).toBeVisible();
    return {
      qty: Number(await row.getAttribute('data-qty')),
      revenue: Number(await row.getAttribute('data-revenue')),
    };
  }

  async rankedOrder(): Promise<string[]> {
    const rows = this.page.getByTestId('ranked-row');
    await expect(rows.first()).toBeVisible();
    return rows.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-dish') ?? ''));
  }
}
