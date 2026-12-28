/**
 * lib/capitalReturn.ts
 *
 * Cash put in against what comes back, and the two snapshot figures the
 * Overview was missing: equity on day one and an annual return. Everything
 * is a rearrangement of figures the tested engines already produce
 * (calculateInvestmentScenario, calculateAcquisitionCosts) -- no formula is
 * restated here, and each function returns null rather than a guess when its
 * inputs do not support a figure.
 */

import type { InvestmentScenarioOutput } from "./premiumTypes";

// ---------------------------------------------------------------------------
// Invested capital vs return
// ---------------------------------------------------------------------------

export type CapitalReturnScenario = Pick<
  InvestmentScenarioOutput,
  "totalCashInvested" | "cashAddedLater" | "netSaleProceedsAtExit" | "cumulativeCashFlow" | "netProfit" | "roiPercent"
>;

export interface CapitalReturnSegment {
  key: "sale_proceeds" | "rental_cash_flow";
  /** Signed: negative when this part takes money away (rent that does not cover costs, a sale that does not clear the loan). */
  amount: number;
  isDeduction: boolean;
  /** Length of the segment on the shared scale, 0-100. */
  widthPercent: number;
}

export interface CapitalReturnSummary {
  holdingYears: number;
  /** Paid at the start. */
  cashInvested: number;
  /** The owner's own money added in years the rent does not cover the costs. */
  cashAddedLater: number;
  /** What the sale leaves after selling costs and the loan. */
  saleProceeds: number;
  /** What the rent leaves in the years it covers the costs. The other years are in cashAddedLater. */
  rentalCashFlow: number;
  /** saleProceeds + rentalCashFlow. */
  totalReturned: number;
  /** Straight from the scenario, so it matches every other place it is shown. */
  netProfit: number;
  roiPercent: number;
  /** The dollar amount that 100% of the scale stands for. */
  scaleMax: number;
  investedWidthPercent: number;
  addedWidthPercent: number;
  /** Net amount returned on the same scale; 0 when nothing comes back. */
  returnedWidthPercent: number;
  segments: CapitalReturnSegment[];
}

const FULL_SCALE_PERCENT = 100;

const HALF_A_DOLLAR = 0.5;

/**
 * Bars on one scale: the cash put in at the start and along the way, and what
 * comes back split into sale proceeds and rental cash flow. Null when
 * there is no cash invested or no holding period to compare over, or when a
 * figure is not a finite number.
 */
export function summarizeCapitalReturn(scenario: CapitalReturnScenario, holdingYears: number): CapitalReturnSummary | null {
  const { totalCashInvested, cashAddedLater, netSaleProceedsAtExit, netProfit, roiPercent } = scenario;
  // The two sums are made in a different order, so what is really nothing can come out as a sliver of a cent.
  const leftOver = scenario.cumulativeCashFlow + cashAddedLater;
  const rentalCashFlow = Math.abs(leftOver) < HALF_A_DOLLAR ? 0 : leftOver;
  const figures = [totalCashInvested, netSaleProceedsAtExit, rentalCashFlow, netProfit, holdingYears];
  if (!figures.every((figure) => Number.isFinite(figure))) return null;
  if (totalCashInvested <= 0 || holdingYears <= 0 || roiPercent === null || !Number.isFinite(roiPercent)) return null;

  const parts: { key: CapitalReturnSegment["key"]; amount: number }[] = [
    { key: "sale_proceeds", amount: netSaleProceedsAtExit },
    { key: "rental_cash_flow", amount: rentalCashFlow },
  ];
  const gains = parts.reduce((sum, part) => sum + Math.max(0, part.amount), 0);
  // A loss larger than both bars still has to fit on the scale.
  const scaleMax = Math.max(totalCashInvested, cashAddedLater, gains, ...parts.map((part) => Math.abs(part.amount)));
  const onScale = (amount: number) => (Math.abs(amount) / scaleMax) * FULL_SCALE_PERCENT;
  const totalReturned = netSaleProceedsAtExit + rentalCashFlow;

  return {
    holdingYears,
    cashInvested: totalCashInvested,
    cashAddedLater,
    saleProceeds: netSaleProceedsAtExit,
    rentalCashFlow,
    totalReturned,
    netProfit,
    roiPercent,
    scaleMax,
    investedWidthPercent: onScale(totalCashInvested),
    addedWidthPercent: onScale(cashAddedLater),
    returnedWidthPercent: onScale(Math.max(0, totalReturned)),
    segments: parts.map((part) => ({
      key: part.key,
      amount: part.amount,
      isDeduction: part.amount < 0,
      widthPercent: onScale(part.amount),
    })),
  };
}

// ---------------------------------------------------------------------------
// Snapshot: equity and annual return
// ---------------------------------------------------------------------------

export interface DayOneEquity {
  /** Estimated value minus what is owed. Negative when more is owed than the home is estimated to be worth. */
  equity: number;
  estimatedValue: number;
  loanBalance: number;
  /** Equity as a share of the estimated value. */
  equitySharePercent: number;
}

/**
 * Equity on the day of purchase: the value estimate minus the loan. Pass the
 * loan amount from calculateAcquisitionCosts (or a real mortgage balance when
 * one is known). Null when there is no usable estimate, so the snapshot shows
 * a dash instead of an equity figure built on nothing.
 */
export function calculateDayOneEquity(estimatedValue: number | null, loanBalance: number): DayOneEquity | null {
  if (estimatedValue === null || !Number.isFinite(estimatedValue) || estimatedValue <= 0) return null;
  if (!Number.isFinite(loanBalance) || loanBalance < 0) return null;
  const equity = estimatedValue - loanBalance;
  return { equity, estimatedValue, loanBalance, equitySharePercent: (equity / estimatedValue) * 100 };
}

/**
 * The estimated annual return for the snapshot: the scenario's cash-on-cash
 * return (a year's rental cash flow over the cash invested). It leaves out
 * appreciation and loan paydown on purpose -- those are in the total ROI over
 * the holding period, which is not an annual figure. Null when no cash is
 * invested.
 */
export function estimateAnnualReturnPercent(
  scenario: Pick<InvestmentScenarioOutput, "cashOnCashReturnPercent" | "totalCashInvested">,
): number | null {
  if (!Number.isFinite(scenario.totalCashInvested) || scenario.totalCashInvested <= 0) return null;
  if (scenario.cashOnCashReturnPercent === null || !Number.isFinite(scenario.cashOnCashReturnPercent)) return null;
  return scenario.cashOnCashReturnPercent;
}
