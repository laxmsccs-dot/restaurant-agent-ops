/**
 * Known-good business data.
 *
 * The app seeds these four dishes into localStorage on first read, so every
 * fresh browser context starts from the same menu. Prices are asserted here on
 * purpose: if someone changes a seed price, the suite should tell us.
 */
export const SEEDED_DISHES = {
  masalaDosa: { name: 'Masala Dosa', price: 80, vegetarian: true },
  chickenBiryani: { name: 'Chicken Biryani', price: 220, vegetarian: false },
  paneerButterMasala: { name: 'Paneer Butter Masala', price: 180, vegetarian: true },
  filterCoffee: { name: 'Filter Coffee', price: 40, vegetarian: true },
} as const;

/** The "dish added today" used by the menu and order scenarios. */
export const NEW_DISH = {
  name: 'QA Special Thali',
  price: 200,
  category: 'Lunch',
  description: 'Unlimited South Indian thali',
  vegetarian: true,
  available: true,
} as const;

export const ORDER_STATUSES = ['new', 'preparing', 'ready', 'served'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export type PaymentMethod = 'cash' | 'upi' | 'card' | 'credit';
