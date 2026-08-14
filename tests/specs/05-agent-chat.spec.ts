import { test, expect } from '../fixtures/app';
import { SEEDED_DISHES } from '../data/testData';

/**
 * Scenario 5 — send the pre-filled question and check the orchestrator routed
 * it to the right specialist and answered from real menu data.
 */
test.describe('Agents chat · orchestrator routing', () => {
  test('the default question is answered by the Menu Agent', async ({ app }) => {
    await app.chat.open();

    const question = await app.chat.defaultQuestion();
    expect(question).toBe("What's vegetarian?");

    await app.chat.send();

    await expect(app.chat.userMessages()).toHaveText([question]);
    expect(await app.chat.lastRoutedTo()).toBe('menu');
    await expect(app.chat.lastAgentMessage().getByTestId('chat-message-route')).toContainText(
      'orchestrator → menu',
    );

    // Answers come from the seeded menu, not from invented dishes.
    const reply = await app.chat.lastReplyText();
    expect(reply).toContain(SEEDED_DISHES.masalaDosa.name);
    expect(reply).toContain(SEEDED_DISHES.paneerButterMasala.name);
    expect(reply).toContain(SEEDED_DISHES.filterCoffee.name);
    expect(reply).not.toContain(SEEDED_DISHES.chickenBiryani.name);
  });

  test('each example chip routes to its specialist', async ({ app, page }) => {
    await app.chat.open();

    const cases = [
      { label: 'Menu', routedTo: 'menu' },
      { label: 'Order', routedTo: 'order' },
      { label: 'Pay', routedTo: 'payment' },
      { label: 'Stock', routedTo: 'stock' },
      { label: 'Insights', routedTo: 'insights' },
    ];

    for (const { label, routedTo } of cases) {
      await page.locator(`[data-testid="chat-example"][data-label="${label}"]`).click();
      await app.chat.send();
      expect(await app.chat.lastRoutedTo(), `"${label}" should route to ${routedTo}`).toBe(routedTo);
    }
  });

  test('an order placed from chat reaches the board', async ({ app }) => {
    await app.chat.open();
    await app.chat.send('Table 9: 2 Masala Dosa, 1 Filter Coffee');

    expect(await app.chat.lastRoutedTo()).toBe('order');
    await expect(app.chat.lastAgentMessage().getByTestId('chat-message-route')).toContainText(
      'wrote order',
    );

    await app.orders.open();
    await expect(app.orders.card(9)).toBeVisible();
    // 2 × ₹80 + ₹40 = ₹200 food → ₹210 payable
    expect(await app.orders.totalOf(9)).toBe(210);
  });

  test('insights stay owner-only from chat', async ({ app }) => {
    await app.nav.open('/chat');
    await app.nav.setRole('staff');

    await app.chat.send('What sold most today?');
    expect(await app.chat.lastReplyText()).toContain('owner-only');
  });
});
