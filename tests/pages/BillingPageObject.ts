import { expect, type FrameLocator, type Locator, type Page } from '@playwright/test';
import type { PaymentMethod } from '../data/testData';

export type BillingStat =
  | 'stat-food'
  | 'stat-cgst'
  | 'stat-sgst'
  | 'stat-billed'
  | 'stat-collected'
  | 'stat-unpaid';

export class BillingPageObject {
  readonly root: Locator;
  readonly locked: Locator;
  readonly summary: Locator;
  readonly counts: Locator;
  readonly agentInput: Locator;
  readonly agentSubmit: Locator;
  readonly agentReply: Locator;

  constructor(private readonly page: Page) {
    this.root = page.getByTestId('page-billing');
    this.locked = page.getByTestId('billing-locked');
    this.summary = page.getByTestId('billing-summary');
    this.counts = page.getByTestId('billing-counts');
    this.agentInput = page.getByTestId('payment-agent-input');
    this.agentSubmit = page.getByTestId('payment-agent-submit');
    this.agentReply = page.getByTestId('payment-agent-reply');
  }

  async open(): Promise<void> {
    await this.page.goto('/billing');
    await expect(this.root).toBeVisible();
    await expect(this.summary).toBeVisible();
  }

  row(table: number): Locator {
    return this.page.locator(`[data-testid="bill-row"][data-table="${table}"]`);
  }

  async statusOf(table: number): Promise<string> {
    return (await this.row(table).getAttribute('data-payment-status')) ?? '';
  }

  async totalOf(table: number): Promise<number> {
    return Number(await this.row(table).getAttribute('data-total'));
  }

  async taxBreakdownOf(table: number): Promise<{ subtotal: number; cgst: number; sgst: number }> {
    const amounts = this.row(table).getByTestId('bill-amounts');
    return {
      subtotal: Number(await amounts.getAttribute('data-subtotal')),
      cgst: Number(await amounts.getAttribute('data-cgst')),
      sgst: Number(await amounts.getAttribute('data-sgst')),
    };
  }

  async stat(name: BillingStat): Promise<number> {
    return Number(await this.page.getByTestId(name).getAttribute('data-value'));
  }

  /**
   * Clicks Print bill and returns the hidden print iframe the app injects.
   * The iframe is removed ~1.75s later, so assert on it straight away.
   */
  async printBill(table: number): Promise<FrameLocator> {
    await this.row(table).getByTestId('bill-print').click();
    return this.page.frameLocator('iframe[aria-hidden="true"]');
  }

  async markPaid(table: number, method: PaymentMethod): Promise<void> {
    const row = this.row(table);
    await row.getByTestId('bill-method-select').selectOption(method);
    await row.getByTestId('bill-mark-paid').click();
    await expect(this.row(table)).toHaveAttribute('data-payment-status', 'paid');
  }

  async markUnpaid(table: number): Promise<void> {
    await this.row(table).getByTestId('bill-mark-unpaid').click();
    await expect(this.row(table)).toHaveAttribute('data-payment-status', 'unpaid');
  }

  async askAgent(message: string): Promise<string> {
    await this.agentInput.fill(message);
    await this.agentSubmit.click();
    await expect(this.agentReply).toBeVisible();
    return (await this.agentReply.textContent()) ?? '';
  }
}
