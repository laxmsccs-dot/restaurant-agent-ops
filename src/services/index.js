// Day 2+ — menuService / orderService talk to Firestore here.
// Why: pages call services; agents call services; not raw Firestore in every file.

export {
  listDishes,
  addDish,
  updateDish,
  removeDish,
  seedMenuIfEmpty,
  dedupeMenuByName,
  getMenuStorageMode,
} from './menuService.js';

export {
  listOrders,
  createOrder,
  updateOrderStatus,
  removeOrder,
  nextStatus,
  getOrdersStorageMode,
  ORDER_STATUSES,
  addItemsToOrder,
  removeItemFromOrder,
  getOpenOrderForTable,
  canEditOrderItems,
} from './orderService.js';

export { summarizeOrders, isToday } from './insightsService.js';

export const SERVICES_READY_FROM = 'Day 2';
