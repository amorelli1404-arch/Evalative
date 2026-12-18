/**
 * lib/kitchenRenovation/stateLabor.ts
 *
 * How construction wages in each US state compare with the national
 * average, used as the starting point for the estimate's local labour
 * adjustment.
 *
 * DATA. Mean hourly wages for carpenters (SOC 47-2031), electricians
 * (47-2111) and plumbers, pipefitters and steamfitters (47-2152), from the
 * US Bureau of Labor Statistics Occupational Employment and Wage
 * Statistics, May 2025 estimates. Retrieved 2026-12-18 from the BLS Public
 * Data API (api.bls.gov, series OEUS<state>...03 and OEUN...03). To refresh,
 * re-query the same series after the next annual release.
 *
 * LIMITS. A wage is not a contractor's price: it leaves out overhead,
 * profit, insurance and how busy local trades are. It is a state average,
 * so a costly city inside a cheaper state is understated. The adjustment
 * is therefore a starting point the user can move, not a local price.
 */

export const STATE_WAGE_SOURCE = "US Bureau of Labor Statistics, Occupational Employment and Wage Statistics, May 2025";

export interface TradeWages {
  carpenters: number;
  electricians: number;
  plumbers: number;
}

export const NATIONAL_TRADE_WAGES: TradeWages = { carpenters: 31.55, electricians: 34.37, plumbers: 34.70 };

export const STATE_TRADE_WAGES = {
  AL: { name: "Alabama", wages: { carpenters: 23.79, electricians: 27.65, plumbers: 27.77 } },
  AK: { name: "Alaska", wages: { carpenters: 38.68, electricians: 43.29, plumbers: 43.49 } },
  AZ: { name: "Arizona", wages: { carpenters: 28.36, electricians: 30.88, plumbers: 32.66 } },
  AR: { name: "Arkansas", wages: { carpenters: 24.69, electricians: 25.71, plumbers: 24.35 } },
  CA: { name: "California", wages: { carpenters: 37.89, electricians: 41.28, plumbers: 39.58 } },
  CO: { name: "Colorado", wages: { carpenters: 31.82, electricians: 31.88, plumbers: 33.22 } },
  CT: { name: "Connecticut", wages: { carpenters: 33.02, electricians: 37.21, plumbers: 36.25 } },
  DE: { name: "Delaware", wages: { carpenters: 30.14, electricians: 34.02, plumbers: 32.75 } },
  DC: { name: "District of Columbia", wages: { carpenters: 31.73, electricians: 42.72, plumbers: 43.85 } },
  FL: { name: "Florida", wages: { carpenters: 25.27, electricians: 27.72, plumbers: 26.94 } },
  GA: { name: "Georgia", wages: { carpenters: 24.18, electricians: 29.37, plumbers: 27.99 } },
  HI: { name: "Hawaii", wages: { carpenters: 42.06, electricians: 44.65, plumbers: 39.81 } },
  ID: { name: "Idaho", wages: { carpenters: 26.96, electricians: 32.02, plumbers: 28.10 } },
  IL: { name: "Illinois", wages: { carpenters: 38.62, electricians: 44.34, plumbers: 44.91 } },
  IN: { name: "Indiana", wages: { carpenters: 31.22, electricians: 34.05, plumbers: 36.37 } },
  IA: { name: "Iowa", wages: { carpenters: 27.71, electricians: 30.38, plumbers: 33.67 } },
  KS: { name: "Kansas", wages: { carpenters: 28.59, electricians: 33.27, plumbers: 34.33 } },
  KY: { name: "Kentucky", wages: { carpenters: 26.36, electricians: 29.52, plumbers: 33.11 } },
  LA: { name: "Louisiana", wages: { carpenters: 24.81, electricians: 29.98, plumbers: 30.11 } },
  ME: { name: "Maine", wages: { carpenters: 30.44, electricians: 37.14, plumbers: 32.00 } },
  MD: { name: "Maryland", wages: { carpenters: 33.19, electricians: 36.28, plumbers: 35.34 } },
  MA: { name: "Massachusetts", wages: { carpenters: 38.31, electricians: 39.21, plumbers: 43.46 } },
  MI: { name: "Michigan", wages: { carpenters: 29.88, electricians: 35.50, plumbers: 37.14 } },
  MN: { name: "Minnesota", wages: { carpenters: 33.81, electricians: 38.86, plumbers: 41.68 } },
  MS: { name: "Mississippi", wages: { carpenters: 23.69, electricians: 27.88, plumbers: 27.25 } },
  MO: { name: "Missouri", wages: { carpenters: 31.25, electricians: 34.77, plumbers: 36.06 } },
  MT: { name: "Montana", wages: { carpenters: 28.68, electricians: 34.58, plumbers: 37.59 } },
  NE: { name: "Nebraska", wages: { carpenters: 26.43, electricians: 30.75, plumbers: 31.59 } },
  NV: { name: "Nevada", wages: { carpenters: 33.29, electricians: 36.40, plumbers: 34.38 } },
  NH: { name: "New Hampshire", wages: { carpenters: 30.82, electricians: 31.63, plumbers: 31.84 } },
  NJ: { name: "New Jersey", wages: { carpenters: 34.61, electricians: 41.68, plumbers: 44.51 } },
  NM: { name: "New Mexico", wages: { carpenters: 27.61, electricians: 28.66, plumbers: 29.71 } },
  NY: { name: "New York", wages: { carpenters: 36.52, electricians: 40.80, plumbers: 40.29 } },
  NC: { name: "North Carolina", wages: { carpenters: 24.28, electricians: 27.33, plumbers: 27.27 } },
  ND: { name: "North Dakota", wages: { carpenters: 27.88, electricians: 33.87, plumbers: 31.81 } },
  OH: { name: "Ohio", wages: { carpenters: 30.09, electricians: 33.09, plumbers: 33.51 } },
  OK: { name: "Oklahoma", wages: { carpenters: 23.85, electricians: 30.49, plumbers: 28.35 } },
  OR: { name: "Oregon", wages: { carpenters: 34.08, electricians: 47.96, plumbers: 47.33 } },
  PA: { name: "Pennsylvania", wages: { carpenters: 30.39, electricians: 36.43, plumbers: 37.05 } },
  RI: { name: "Rhode Island", wages: { carpenters: 30.92, electricians: 35.65, plumbers: 39.23 } },
  SC: { name: "South Carolina", wages: { carpenters: 26.61, electricians: 28.38, plumbers: 26.87 } },
  SD: { name: "South Dakota", wages: { carpenters: 24.68, electricians: 29.80, plumbers: 26.70 } },
  TN: { name: "Tennessee", wages: { carpenters: 25.96, electricians: 30.55, plumbers: 29.09 } },
  TX: { name: "Texas", wages: { carpenters: 24.51, electricians: 28.50, plumbers: 29.22 } },
  UT: { name: "Utah", wages: { carpenters: 26.62, electricians: 31.39, plumbers: 30.87 } },
  VT: { name: "Vermont", wages: { carpenters: 29.81, electricians: 35.27, plumbers: 33.16 } },
  VA: { name: "Virginia", wages: { carpenters: 26.63, electricians: 32.62, plumbers: 29.16 } },
  WA: { name: "Washington", wages: { carpenters: 38.06, electricians: 45.42, plumbers: 42.69 } },
  WV: { name: "West Virginia", wages: { carpenters: 24.30, electricians: 32.61, plumbers: 28.26 } },
  WI: { name: "Wisconsin", wages: { carpenters: 31.39, electricians: 35.49, plumbers: 40.73 } },
  WY: { name: "Wyoming", wages: { carpenters: 28.53, electricians: 35.99, plumbers: 29.76 } },
} as const satisfies Record<string, { name: string; wages: TradeWages }>;

export type StateCode = keyof typeof STATE_TRADE_WAGES;

export const STATE_CODES = Object.keys(STATE_TRADE_WAGES) as StateCode[];

export function isStateCode(value: string): value is StateCode {
  return Object.prototype.hasOwnProperty.call(STATE_TRADE_WAGES, value);
}

const TRADES: readonly (keyof TradeWages)[] = ["carpenters", "electricians", "plumbers"];

/**
 * The state's construction wages relative to the national average, as a
 * whole percent: the three trades' ratios averaged with equal weight.
 * +12 means wages about 12% above the national average.
 */
export function stateLaborAdjustmentPercent(state: StateCode): number {
  const wages: TradeWages = STATE_TRADE_WAGES[state].wages;
  const meanRatio = TRADES.reduce((sum, trade) => sum + wages[trade] / NATIONAL_TRADE_WAGES[trade], 0) / TRADES.length;
  return Math.round((meanRatio - 1) * 100);
}
