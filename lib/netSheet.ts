/**
 * lib/netSheet.ts
 *
 * The seller net sheet: what the client keeps from a sale at one price,
 * after the mortgage payoff, the commission and the closing costs. Every
 * cost is entered by the agent. A cost left blank is missing, never zero and
 * never a typical figure, and there is no net figure until all are in.
 *
 * An estimate for a conversation, not a settlement statement: prorated
 * taxes, credits and payoff interest are only in it if the agent adds them.
 */

export interface NetSheetCosts {
  /** Dollars still owed on every loan the sale pays off. Zero when the home is paid off. */
  mortgagePayoff: number | null;
  /** Total commission as a percent of the sale price. */
  commissionPercent: number | null;
  /** The seller's closing costs in dollars: title, transfer tax, escrow and recording. */
  closingCosts: number | null;
  /** Repairs, credits to the buyer or anything else. Optional: blank leaves it out. */
  otherCosts: number | null;
}

export const EMPTY_COSTS: NetSheetCosts = { mortgagePayoff: null, commissionPercent: null, closingCosts: null, otherCosts: null };

export const COST_LABELS: Record<keyof NetSheetCosts, string> = {
  mortgagePayoff: "Mortgage payoff",
  commissionPercent: "Commission",
  closingCosts: "Closing costs",
  otherCosts: "Other costs",
};

/** The costs a net figure cannot be worked out without. */
export const REQUIRED_COSTS = ["mortgagePayoff", "commissionPercent", "closingCosts"] as const satisfies readonly (keyof NetSheetCosts)[];

export const MAX_COST = 100_000_000;
export const MAX_COMMISSION_PERCENT = 100;

export interface NetSheet {
  price: number;
  commission: number;
  mortgagePayoff: number;
  closingCosts: number;
  otherCosts: number;
  totalCosts: number;
  /** Sale price less every cost. Below zero, the client has to bring this much to closing. */
  net: number;
  isShortfall: boolean;
}

export type NetSheetResult = { status: "ok"; sheet: NetSheet } | { status: "missing"; missing: string[] };

const isUsable = (value: number | null): value is number => value !== null && Number.isFinite(value) && value >= 0;

export function missingCosts(costs: NetSheetCosts): string[] {
  return REQUIRED_COSTS.filter((key) => !isUsable(costs[key])).map((key) => COST_LABELS[key]);
}

/** In whole dollars, as every figure is shown: with half a dollar in it the column of the net sheet would not add up. */
export const commissionAt = (price: number, percent: number): number => Math.round(price * (percent / 100));

/** The net sheet at one price, or what has to be entered first. */
export function netSheet(price: number | null, costs: NetSheetCosts): NetSheetResult {
  const missing = [...(price !== null && Number.isFinite(price) && price > 0 ? [] : ["List price"]), ...missingCosts(costs)];
  if (missing.length > 0 || price === null) return { status: "missing", missing };
  const mortgagePayoff = costs.mortgagePayoff ?? 0;
  const closingCosts = costs.closingCosts ?? 0;
  const otherCosts = isUsable(costs.otherCosts) ? costs.otherCosts : 0;
  const commission = commissionAt(price, costs.commissionPercent ?? 0);
  const totalCosts = mortgagePayoff + commission + closingCosts + otherCosts;
  const net = price - totalCosts;
  return { status: "ok", sheet: { price, commission, mortgagePayoff, closingCosts, otherCosts, totalCosts, net, isShortfall: net < 0 } };
}

/** "Estimated net to your client" or, when the costs are more than the price, what they would owe. */
export function netLabel(sheet: Pick<NetSheet, "isShortfall">): string {
  return sheet.isShortfall ? "Your client would owe at closing" : "Estimated net to your client";
}
