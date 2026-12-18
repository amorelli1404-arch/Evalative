/**
 * lib/holdingProjection.ts
 *
 * The investment scenario, year by year. calculateInvestmentScenario answers
 * "where do I stand at the end of the holding period?"; this asks it the same
 * question for every year on the way there, so a chart can show the position
 * building up. It adds no formulas of its own -- each point IS that scenario
 * with the holding period shortened -- so the last point always equals the
 * figures reported everywhere else in the app.
 */

import { calculateInvestmentScenario, type InvestmentScenarioInputs } from "./premiumTypes";

export interface HoldingYearPoint {
  /** Years since purchase. 0 is the day of purchase. */
  year: number;
  propertyValue: number;
  loanBalance: number;
  equity: number;
  /** Rental cash flow collected so far (negative when the property costs money to hold). */
  cumulativeCashFlow: number;
  /** Net profit if sold at this point: sale proceeds after costs, plus cash flow so far, minus cash invested. */
  netIfSold: number;
}

function holdingYearMarks(holdingYears: number): number[] {
  if (!Number.isFinite(holdingYears) || holdingYears <= 0) return [0];
  const wholeYears = Array.from({ length: Math.floor(holdingYears) + 1 }, (_, year) => year);
  return Number.isInteger(holdingYears) ? wholeYears : [...wholeYears, holdingYears];
}

export function projectHolding(inputs: InvestmentScenarioInputs): HoldingYearPoint[] {
  return holdingYearMarks(inputs.holdingYears).map((year) => {
    const atYear = calculateInvestmentScenario({ ...inputs, holdingYears: year });
    return {
      year,
      propertyValue: atYear.projectedValueAtExit,
      loanBalance: atYear.remainingLoanBalanceAtExit,
      equity: atYear.totalEquityAtExit,
      cumulativeCashFlow: atYear.annualCashFlow * year,
      netIfSold: atYear.netProfit,
    };
  });
}

/** The first projected year in which selling would at least return the cash put in; null if none does. */
export function breakEvenSaleYear(points: HoldingYearPoint[]): number | null {
  const first = points.find((point) => point.netIfSold >= 0);
  return first ? first.year : null;
}
