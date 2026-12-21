/**
 * lib/portfolioVisuals.ts
 *
 * Shapes for the dashboard home's portfolio graphics: how the total value
 * splits across properties, how much of it is equity, and where a month's
 * rent goes. Presentation only: every input is a figure the portfolio
 * endpoint already returned, and nothing here estimates a missing one. A
 * graphic that would need a figure the data does not have returns null, so
 * the screen can say so instead of drawing a guess.
 */

import type { PortfolioProperty } from "./api/client";

export interface ValueShare {
  id: string;
  label: string;
  value: number;
  /** 0..1 of the properties that have a value. */
  share: number;
}

/** Each property's slice of the combined value, largest first. Properties without a value are left out. */
export function valueShares(properties: readonly PortfolioProperty[]): ValueShare[] {
  const valued = properties.filter((p): p is PortfolioProperty & { current_value: number } => p.current_value !== null && p.current_value > 0);
  const total = valued.reduce((sum, p) => sum + p.current_value, 0);
  if (total <= 0) return [];
  return valued
    .map((p) => ({ id: p.property_id, label: p.address_line1, value: p.current_value, share: p.current_value / total }))
    .sort((a, b) => b.value - a.value);
}

export interface EquitySplit {
  equity: number;
  loan: number;
  /** 0..1 of the value. */
  equityShare: number;
  loanShare: number;
  /** Loan as a percentage of value, one decimal. */
  loanToValuePercent: number;
}

/**
 * Equity against the loan, for a stacked bar. Only when the value, the loan
 * and the equity cover the same properties: totals over different sets
 * would draw a bar whose parts do not add up.
 */
export function equitySplit(summary: {
  total_portfolio_value: number | null;
  total_portfolio_value_property_count: number;
  total_mortgage_balance: number | null;
  total_mortgage_balance_property_count: number;
  total_estimated_equity: number | null;
  total_estimated_equity_property_count: number;
}): EquitySplit | null {
  const { total_portfolio_value: value, total_mortgage_balance: loan, total_estimated_equity: equity } = summary;
  if (value === null || loan === null || equity === null || value <= 0) return null;
  const counts = [summary.total_portfolio_value_property_count, summary.total_mortgage_balance_property_count, summary.total_estimated_equity_property_count];
  if (counts.some((count) => count !== counts[0])) return null;
  const loanShare = Math.min(1, Math.max(0, loan / value));
  return {
    equity,
    loan,
    equityShare: 1 - loanShare,
    loanShare,
    loanToValuePercent: Math.round((loan / value) * 1000) / 10,
  };
}

export interface MonthlyFlow {
  rent: number;
  mortgage: number;
  /** Rent left after the mortgage and the net: running costs, vacancy and the rest. Null when the figures do not leave a sensible remainder. */
  otherCosts: number | null;
  net: number;
  /** How many properties the flow covers. */
  propertyCount: number;
}

/**
 * Where a month's rent goes, summed over the properties that report rent,
 * mortgage payment and net cash flow alike. Null when none does.
 */
export function monthlyFlow(properties: readonly PortfolioProperty[]): MonthlyFlow | null {
  const complete = properties.filter((p) => p.monthly_rent !== null && p.monthly_mortgage_payment !== null && p.monthly_net_cash_flow !== null);
  if (complete.length === 0) return null;
  const rent = complete.reduce((sum, p) => sum + (p.monthly_rent as number), 0);
  const mortgage = complete.reduce((sum, p) => sum + (p.monthly_mortgage_payment as number), 0);
  const net = complete.reduce((sum, p) => sum + (p.monthly_net_cash_flow as number), 0);
  const remainder = rent - mortgage - net;
  return { rent, mortgage, otherCosts: remainder >= 0 ? remainder : null, net, propertyCount: complete.length };
}
