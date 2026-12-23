/**
 * lib/demo/index.ts
 *
 * Sample data for the sample property. Everything the dashboard shows when no
 * property is connected and the figure would otherwise need the backend is
 * built here, and only here.
 *
 * Rules, enforced by construction:
 *   - Pure builders: no React, no fetch, no clock. Same inputs, same output.
 *   - Each builder returns the existing z.infer type from lib/api/client.ts
 *     and its output parses with the real zod schema (see the tests).
 *   - Demo output is never put in the SWR cache and never mixed into real
 *     data; lib/demo/mode.ts resolveDataSource makes demo reachable only
 *     while there is no property id.
 *   - Read-only. There is no demo for creating a property, running an
 *     evaluation, saving mortgage details, the condition survey or the
 *     Decision Journal PDF. Demo ids start with "demo-" (isDemoId) and must
 *     never be sent to the API.
 *   - Every attribution or source string starts with "Sample data", and no
 *     demo listing carries a real street address.
 *   - There is deliberately no demo `Property`: use DEMO_SUBJECT for the
 *     sample home's facts and DemoPropertyDetails for the comparison board.
 */

export * from "./mode";
export * from "./confidenceScale";
export * from "./demoSubject";
export * from "./demoRates";
export * from "./demoPriceIndex";
export * from "./demoMarketData";
export * from "./demoMarketIntelligence";
export * from "./demoSalesComparison";
export * from "./demoValuationReport";
export * from "./demoInvestmentMetrics";
export * from "./demoPortfolio";
export * from "./demoAlerts";
export { solveIrrPercent, netPresentValue } from "./irr";
