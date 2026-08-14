import { expect, type Locator, type Page } from '@playwright/test';
import type { OrderStatus } from '../data/testData';

export type OrderLine = { dish: string; qty: number };

export class OrdersPageObject {
  readonly root: Locator;
  readonly tableInput: Locator;
  readonly dishSelect: Locator;
  readonly qtyInput: Locator;
  readonly addItemButton: Locator;
  readonly submitButton: Locator;
  readonly board: Locator;
  readonly editPanel: Locator;
  readonly agentInput: Locator;
  readonly agentSubmit: Locator;
  readonly agentReply: Locator;

  constructor(private readonly page: Page) {
    this.root = page.getByTestId('page-orders');
    this.tableInput = page.getByTestId('order-table-input');
    this.dishSelect = page.getByTestId('order-dish-select');
    this.qtyInput = page.getByTestId('order-qty-input');
    this.addItemButton = page.getByTestId('order-add-item');
    this.submitButton = page.getByTestId('order-submit');
    this.board = page.getByTestId('order-board');
    this.editPanel = page.getByTestId('order-edit-panel');
    this.agentInput = page.getByTestId('order-agent-input');
    this.agentSubmit = page.getByTestId('order-agent-submit');
    this.agentReply = page.getByTestId('order-agent-reply-text');
  }

  async open(): Promise<void> {
    await this.page.goto('/orders');
    await expect(this.root).toBeVisible();
    await expect(this.board).toBeVisible();
  }

  card(table: number): Locator {
    return this.page.locator(`[data-testid="order-card"][data-table="${table}"]`);
  }

  column(status: OrderStatus): Locator {
    return this.page.locator(`[data-testid="board-column"][data-status="${status}"]`);
  }

  async columnCount(status: OrderStatus): Promise<number> {
    const count = this.column(status).getByTestId('board-column-count');
    return Number(await count.getAttribute('data-count'));
  }

  /** Dish options are labelled "Name (₹price)", so match on the name only. */
  private async selectDish(select: Locator, dishName: string): Promise<void> {
    const value = await select
      .locator('option', { hasText: dishName })
      .first()
      .getAttribute('value');
    if (!value) throw new Error(`Dish "${dishName}" is not selectable — is it available?`);
    await select.selectOption(value);
  }

  async addLineItem(dishName: string, qty: number): Promise<void> {
    await this.selectDish(this.dishSelect, dishName);
    await this.qtyInput.fill(String(qty));
    await this.addItemButton.click();
    await expect(
      this.page.locator(`[data-testid="order-line-item"][data-item-name="${dishName}"]`),
    ).toBeVisible();
  }

  async createOrder(table: number, lines: OrderLine[]): Promise<void> {
    await this.tableInput.fill(String(table));
    for (const line of lines) {
      await this.addLineItem(line.dish, line.qty);
    }
    await this.submitButton.click();
    await expect(this.card(table)).toBeVisible();
  }

  async statusOf(table: number): Promise<string> {
    return (await this.card(table).getAttribute('data-status')) ?? '';
  }

  async totalOf(table: number): Promise<number> {
    const total = this.card(table).getByTestId('order-card-total');
    return Number(await total.getAttribute('data-total'));
  }

  async advance(table: number, expectedStatus: OrderStatus): Promise<void> {
    await this.card(table).getByTestId('order-card-advance').click();
    await expect(this.card(table)).toHaveAttribute('data-status', expectedStatus);
  }

  async openEditItems(table: number): Promise<void> {
    await this.card(table).getByTestId('order-card-edit').click();
    await expect(this.editPanel).toBeVisible();
  }

  editLine(dishName: string): Locator {
    return this.page.locator(`[data-testid="order-edit-item"][data-item-name="${dishName}"]`);
  }

  async addToEditingOrder(dishName: string, qty: number): Promise<void> {
    await this.selectDish(this.page.getByTestId('order-edit-dish-select'), dishName);
    await this.page.getByTestId('order-edit-qty-input').fill(String(qty));
    await this.page.getByTestId('order-edit-add').click();
    await expect(this.editLine(dishName)).toBeVisible();
  }

  /** Cancelling a line raises a confirm(), auto-accepted by the test fixture. */
  async cancelEditingLine(dishName: string): Promise<void> {
    await this.editLine(dishName).getByTestId('order-edit-cancel-item').click();
    await expect(this.editLine(dishName)).toHaveCount(0);
  }

  async closeEditPanel(): Promise<void> {
    await this.page.getByTestId('order-edit-close').click();
    await expect(this.editPanel).toBeHidden();
  }

  /** Delete raises a confirm(), auto-accepted by the test fixture. */
  async deleteOrder(table: number): Promise<void> {
    await this.card(table).getByTestId('order-card-delete').click();
    await expect(this.card(table)).toHaveCount(0);
  }

  async askAgent(message: string): Promise<string> {
    await this.agentInput.fill(message);
    await this.agentSubmit.click();
    await expect(this.agentReply).toBeVisible();
    return (await this.agentReply.textContent()) ?? '';
  }
}
