/**
 * lib/riskScenarios.ts
 *
 * "What if it goes wrong?" in dollars. Each scenario changes ONE input of the
 * user's own base case and re-runs the tested scenario engine, then reports
 * the difference from the base case. The sizes of the shocks are fixed,
 * stated beside each result, and are illustrations, not forecasts. The
 * five- and ten-year snapshots are the same engine run at those horizons.
 */

import { calculateInvestmentScenario, type InvestmentScenarioInputs, type InvestmentScenarioOutput } from "./premiumTypes";

export const RISK_SHOCKS = {
  ratePoints: 1,
  rentFallPercent: 10,
  emptyMonths: 2,
  valueFallPercent: 10,
  upkeepRisePercent: 50,
} as const;

const MONTHS_PER_YEAR = 12;

export type RiskScenarioId = "rate_rise" | "rent_fall" | "vacancy" | "value_fall" | "upkeep_rise";

export interface RiskScenario {
  id: RiskScenarioId;
  title: string;
  /** What was changed, with the numbers. */
  change: string;
  monthlyCashFlow: number;
  /** Against the base case; negative is worse. */
  monthlyCashFlowChange: number;
  annualCashFlowChange: number;
  netProfit: number;
  /** Net profit at the end of the holding period against the base case; negative is worse. */
  netProfitChange: number;
}

function percent(value: number): string {
  return `${Number(value.toFixed(2))}%`;
}

function dollars(value: number): string {
  return `$${Math.round(value).toLocaleString("en-US")}`;
}

interface Shock {
  id: RiskScenarioId;
  title: string;
  change: string;
  output: InvestmentScenarioOutput;
}

function buildShocks(base: InvestmentScenarioInputs, baseOutput: InvestmentScenarioOutput): Shock[] {
  const run = calculateInvestmentScenario;
  const vacancy = base.vacancyPercent ?? 0;
  const shockedVacancy = Math.min(100, vacancy + (RISK_SHOCKS.emptyMonths / MONTHS_PER_YEAR) * 100);
  const shockedRent = base.monthlyRent * (1 - RISK_SHOCKS.rentFallPercent / 100);
  const upkeepFactor = 1 + RISK_SHOCKS.upkeepRisePercent / 100;
  // A one-off fall at sale: the value the holding period ends on is cut, the yearly running figures are not.
  const lostValue = baseOutput.projectedValueAtExit * (RISK_SHOCKS.valueFallPercent / 100);
  const lostProceeds = lostValue * (1 - base.sellingCostPercent / 100);
  return [
    {
      id: "rate_rise",
      title: `Mortgage rate ${RISK_SHOCKS.ratePoints} point higher`,
      change: `${percent(base.interestRatePercent)} becomes ${percent(base.interestRatePercent + RISK_SHOCKS.ratePoints)} for the whole loan.`,
      output: run({ ...base, interestRatePercent: base.interestRatePercent + RISK_SHOCKS.ratePoints }),
    },
    {
      id: "rent_fall",
      title: `Rent ${RISK_SHOCKS.rentFallPercent}% lower`,
      change: `${dollars(base.monthlyRent)} a month becomes ${dollars(shockedRent)}.`,
      output: run({ ...base, monthlyRent: shockedRent }),
    },
    {
      id: "vacancy",
      title: `${RISK_SHOCKS.emptyMonths} more empty months a year`,
      change: `The allowance for empty months goes from ${percent(vacancy)} to ${percent(shockedVacancy)} of the rent.`,
      output: run({ ...base, vacancyPercent: shockedVacancy }),
    },
    {
      id: "upkeep_rise",
      title: `Upkeep ${RISK_SHOCKS.upkeepRisePercent}% more expensive`,
      change: `Maintenance goes from ${percent(base.annualMaintenancePercent)} to ${percent(base.annualMaintenancePercent * upkeepFactor)} of the price each year.`,
      output: run({ ...base, annualMaintenancePercent: base.annualMaintenancePercent * upkeepFactor }),
    },
    {
      id: "value_fall",
      title: `Value ${RISK_SHOCKS.valueFallPercent}% lower at sale`,
      change: `The sale price after ${base.holdingYears} years is ${dollars(lostValue)} lower than projected. Monthly cash flow is unaffected.`,
      output: { ...baseOutput, netProfit: baseOutput.netProfit - lostProceeds },
    },
  ];
}

/** The base case with one thing made worse at a time, as differences in dollars. */
export function buildRiskScenarios(base: InvestmentScenarioInputs): RiskScenario[] {
  const baseOutput = calculateInvestmentScenario(base);
  return buildShocks(base, baseOutput).map(({ id, title, change, output }) => ({
    id,
    title,
    change,
    monthlyCashFlow: output.monthlyCashFlow,
    monthlyCashFlowChange: output.monthlyCashFlow - baseOutput.monthlyCashFlow,
    annualCashFlowChange: output.annualCashFlow - baseOutput.annualCashFlow,
    netProfit: output.netProfit,
    netProfitChange: output.netProfit - baseOutput.netProfit,
  }));
}

export const PROJECTION_HORIZONS = [5, 10] as const;

export interface HorizonSnapshot {
  years: number;
  propertyValue: number;
  loanBalance: number;
  equity: number;
  cumulativeCashFlow: number;
  /** Sale proceeds after costs and the loan, plus cash flow so far, minus the cash put in. */
  netIfSold: number;
  totalCashInvested: number;
}

/** The base case at five and ten years, whatever holding period is set. */
export function projectHorizons(base: InvestmentScenarioInputs, horizons: readonly number[] = PROJECTION_HORIZONS): HorizonSnapshot[] {
  return horizons.map((years) => {
    const output = calculateInvestmentScenario({ ...base, holdingYears: years });
    return {
      years,
      propertyValue: output.projectedValueAtExit,
      loanBalance: output.remainingLoanBalanceAtExit,
      equity: output.totalEquityAtExit,
      cumulativeCashFlow: output.cumulativeCashFlow,
      netIfSold: output.netProfit,
      totalCashInvested: output.totalCashInvested,
    };
  });
}
