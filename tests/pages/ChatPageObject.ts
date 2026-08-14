import { expect, type Locator, type Page } from '@playwright/test';

export class ChatPageObject {
  readonly root: Locator;
  readonly input: Locator;
  readonly sendButton: Locator;
  readonly messages: Locator;

  constructor(private readonly page: Page) {
    this.root = page.getByTestId('page-chat');
    this.input = page.getByTestId('chat-input');
    this.sendButton = page.getByTestId('chat-send');
    this.messages = page.getByTestId('chat-message');
  }

  async open(): Promise<void> {
    await this.page.goto('/chat');
    await expect(this.root).toBeVisible();
    await expect(this.sendButton).toBeEnabled();
  }

  /** The chat box is pre-filled with a default question. */
  async defaultQuestion(): Promise<string> {
    return this.input.inputValue();
  }

  agentMessages(): Locator {
    return this.page.locator('[data-testid="chat-message"][data-role="agent"]');
  }

  userMessages(): Locator {
    return this.page.locator('[data-testid="chat-message"][data-role="user"]');
  }

  /** Sends the current input (or `text` when provided) and waits for the reply. */
  async send(text?: string): Promise<void> {
    const before = await this.agentMessages().count();
    if (text !== undefined) await this.input.fill(text);
    await this.sendButton.click();
    await expect(this.agentMessages()).toHaveCount(before + 1);
    await expect(this.sendButton).toBeEnabled();
  }

  lastAgentMessage(): Locator {
    return this.agentMessages().last();
  }

  async lastRoutedTo(): Promise<string> {
    return (await this.lastAgentMessage().getAttribute('data-routed-to')) ?? '';
  }

  async lastReplyText(): Promise<string> {
    const text = this.lastAgentMessage().getByTestId('chat-message-text');
    return (await text.textContent()) ?? '';
  }
}
