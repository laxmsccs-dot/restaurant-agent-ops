import { expect, type Locator, type Page } from '@playwright/test';

export type DishInput = {
  name: string;
  price: number;
  category?: string;
  description?: string;
  vegetarian?: boolean;
  available?: boolean;
};

export class MenuPageObject {
  readonly root: Locator;
  readonly nameInput: Locator;
  readonly priceInput: Locator;
  readonly categoryInput: Locator;
  readonly descriptionInput: Locator;
  readonly vegetarianCheckbox: Locator;
  readonly availableCheckbox: Locator;
  readonly submitButton: Locator;
  readonly dishCount: Locator;
  readonly agentInput: Locator;
  readonly agentSubmit: Locator;
  readonly agentReply: Locator;

  constructor(private readonly page: Page) {
    this.root = page.getByTestId('page-menu');
    this.nameInput = page.getByTestId('dish-name-input');
    this.priceInput = page.getByTestId('dish-price-input');
    this.categoryInput = page.getByTestId('dish-category-input');
    this.descriptionInput = page.getByTestId('dish-description-input');
    this.vegetarianCheckbox = page.getByTestId('dish-vegetarian-checkbox');
    this.availableCheckbox = page.getByTestId('dish-available-checkbox');
    this.submitButton = page.getByTestId('dish-submit');
    this.dishCount = page.getByTestId('dish-count');
    this.agentInput = page.getByTestId('menu-agent-input');
    this.agentSubmit = page.getByTestId('menu-agent-submit');
    this.agentReply = page.getByTestId('menu-agent-reply-text');
  }

  async open(): Promise<void> {
    await this.page.goto('/menu');
    await expect(this.root).toBeVisible();
  }

  row(dishName: string): Locator {
    return this.page.locator(`[data-testid="dish-row"][data-dish-name="${dishName}"]`);
  }

  async dishNames(): Promise<string[]> {
    const rows = this.page.getByTestId('dish-row');
    await expect(rows.first()).toBeVisible();
    return rows.evaluateAll((nodes) =>
      nodes.map((n) => n.getAttribute('data-dish-name') ?? ''),
    );
  }

  async countFromHeading(): Promise<number> {
    return Number(await this.dishCount.getAttribute('data-count'));
  }

  async addDish(dish: DishInput): Promise<void> {
    await this.nameInput.fill(dish.name);
    await this.priceInput.fill(String(dish.price));
    if (dish.category) await this.categoryInput.fill(dish.category);
    if (dish.description) await this.descriptionInput.fill(dish.description);
    await this.vegetarianCheckbox.setChecked(dish.vegetarian ?? true);
    await this.availableCheckbox.setChecked(dish.available ?? true);
    await this.submitButton.click();
    await expect(this.row(dish.name)).toBeVisible();
  }

  /** Delete relies on a native confirm(), auto-accepted by the test fixture. */
  async deleteDish(dishName: string): Promise<void> {
    await this.row(dishName).getByTestId('dish-delete').click();
    await expect(this.row(dishName)).toHaveCount(0);
  }

  async askAgent(question: string): Promise<string> {
    await this.agentInput.fill(question);
    await this.agentSubmit.click();
    await expect(this.agentReply).toBeVisible();
    return (await this.agentReply.textContent()) ?? '';
  }
}
