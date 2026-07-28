/**
 * Day 2: Menu Agent reads menu data.
 * Day 3: Order Agent writes orders.
 * Day 4: Orchestrator routes to Menu or Order.
 * Day 5: Insights Agent.
 *
 * Why separate agents?
 * - Easier to test and enhance one area without breaking others
 * - Orchestrator routes: menu questions → menuAgent, "table 4 wants…" → orderAgent
 */

export { AGENT_NAMES } from './names.js';
export { runMenuAgent } from './menuAgent.js';
export { runOrderAgent } from './orderAgent.js';
export { runOrchestrator } from './orchestrator.js';
export { runInsightsAgent } from './insightsAgent.js';
