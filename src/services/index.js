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
  PAYMENT_STATUSES,
  PAYMENT_METHODS,
  addItemsToOrder,
  removeItemFromOrder,
  getOpenOrderForTable,
  getLatestOrderForTable,
  canEditOrderItems,
  markOrderPaid,
  markOrderUnpaid,
} from './orderService.js';

export {
  summarizePayments,
  listBillsToday,
  formatBillLine,
  GST_CONFIG,
  computeGst,
  formatGstBreakdown,
} from './paymentService.js';

export { summarizeOrders, isToday } from './insightsService.js';

export {
  listStockItems,
  addStockItem,
  updateStockItem,
  removeStockItem,
  adjustStock,
  seedStockIfEmpty,
  getLowStockItems,
  findStockItemByName,
  summarizeStock,
  getStockStorageMode,
  listStockMovements,
  summarizeMovements,
  MOVEMENT_TYPES,
  STOCK_UNITS,
} from './stockService.js';

export const SERVICES_READY_FROM = 'Day 2';
