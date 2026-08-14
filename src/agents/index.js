/**
 * Day 2: Menu Agent reads menu data.
 * Day 3: Order Agent writes orders.
 * Day 4: Orchestrator routes to specialists.
 * Day 5: Insights Agent.
 * Payment: track paid/unpaid (no gateway).
 */

export { AGENT_NAMES } from './names.js';
export { runMenuAgent } from './menuAgent.js';
export { runOrderAgent } from './orderAgent.js';
export { runOrchestrator } from './orchestrator.js';
export { runInsightsAgent } from './insightsAgent.js';
export { runPaymentAgent } from './paymentAgent.js';
export { runStockAgent } from './stockAgent.js';
