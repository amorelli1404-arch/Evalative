/**
 * lib/verdictSensitivity.ts
 *
 * "What would change the verdict?" The investment assessment is a pure
 * function of the shared assumptions and the valuation evidence, so the
 * answer is found by re-running that same assessment with one input moved:
 * the purchase price, the rent or the mortgage rate. Nothing here is a
 * separate model -- every threshold reported is a value at which the real
 * assessment returns a different rating.
 */

import {
  calculateInvestmentScenario,
  toFinancingInputs,
  toInvestmentScenarioInputs,
  type InvestmentScenarioOutput,
  type PropertyAssumptions,
} from "./premiumTypes";
import {
  calculateAcquisitionCosts,
  calculateInvestmentAssessment,
  calculateYieldMetrics,
  type AcquisitionCosts,
  type AssessmentRating,
  type InvestmentAssessment,
  type YieldMetrics,
} from "./workspaceAnalytics";

/** The part of the valuation evidence the assessment depends on. */
export interface ValuationBasis {
  estimatedValue: number | null;
  confidence: number | null;
  isSampleData: boolean;
}

export interface PropertyAssessment {
  acquisition: AcquisitionCosts;
  yields: YieldMetrics;
  baseCase: InvestmentScenarioOutput;
  assessment: InvestmentAssessment;
}

/** The full chain from assumptions to verdict, shared by the workspace and the sensitivity search. */
export function assessProperty(assumptions: PropertyAssumptions, basis: ValuationBasis): PropertyAssessment {
  const acquisition = calculateAcquisitionCosts({
    purchasePrice: assumptions.homeValue,
    downPaymentPercent: assumptions.downPaymentPercent,
    closingCostPercent: assumptions.closingCostPercent,
    renovationBudget: assumptions.renovationBudget,
  });
  const yields = calculateYieldMetrics(toFinancingInputs(assumptions), acquisition.totalAcquisitionCost);
  const baseCase = calculateInvestmentScenario(toInvestmentScenarioInputs(assumptions));
  const assessment = calculateInvestmentAssessment({
    askingPrice: assumptions.homeValue,
    estimatedValue: basis.estimatedValue,
    valuationConfidence: basis.confidence,
    isSampleData: basis.isSampleData,
    monthlyCashFlow: baseCase.monthlyCashFlow,
    cashOnCashPercent: baseCase.cashOnCashReturnPercent,
    grossYieldPercent: yields.grossYieldPercent,
    dscr: yields.dscr,
  });
  return { acquisition, yields, baseCase, assessment };
}

export type VerdictLever = "price" | "rent" | "rate";

export interface VerdictChange {
  lever: VerdictLever;
  direction: "improves" | "weakens";
  currentValue: number;
  /** The nearest searched value at which the rating is different. */
  thresholdValue: number;
  /** The searched value one step closer to today, where the rating is still the current one. */
  previousValue: number;
  resultingRating: AssessmentRating;
}

/** How far each input is moved, and in what steps. Search limits, not forecasts. */
export const SENSITIVITY_RANGE = {
  price: { stepPercent: 0.5, maxPercent: 30, roundTo: 100 },
  rent: { step: 25, maxPercent: 50 },
  rate: { step: 0.125, maxPoints: 3, floor: 0.5 },
} as const;

const RATING_RANK: Record<AssessmentRating, number> = { avoid: 0, hold: 1, buy: 2 };

interface LeverSearch {
  lever: VerdictLever;
  key: "homeValue" | "monthlyRent" | "interestRatePercent";
  steps: number;
  /** Value `index` steps away from today in the favourable (+1) or unfavourable (-1) direction. */
  valueAt: (index: number, favourable: 1 | -1) => number;
}

function leverSearches(a: PropertyAssumptions): LeverSearch[] {
  const { price, rent, rate } = SENSITIVITY_RANGE;
  return [
    {
      lever: "price",
      key: "homeValue",
      steps: Math.round(price.maxPercent / price.stepPercent),
      // A lower price is the favourable direction.
      valueAt: (i, f) => Math.round((a.homeValue * (1 - (f * i * price.stepPercent) / 100)) / price.roundTo) * price.roundTo,
    },
    {
      lever: "rent",
      key: "monthlyRent",
      steps: Math.floor((a.monthlyRent * (rent.maxPercent / 100)) / rent.step),
      valueAt: (i, f) => a.monthlyRent + f * i * rent.step,
    },
    {
      lever: "rate",
      key: "interestRatePercent",
      steps: Math.round(rate.maxPoints / rate.step),
      // A lower rate is the favourable direction.
      valueAt: (i, f) => Math.max(rate.floor, Math.round((a.interestRatePercent - f * i * rate.step) * 1000) / 1000),
    },
  ];
}

/**
 * The first step (1..steps) at which `isChanged` holds, or null. Each lever
 * moves the score in one direction only, so a binary search finds it.
 */
function firstChangedStep(steps: number, isChanged: (index: number) => boolean): number | null {
  if (steps < 1 || !isChanged(steps)) return null;
  let low = 1;
  let high = steps;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (isChanged(mid)) high = mid;
    else low = mid + 1;
  }
  return low;
}

/**
 * For price, rent and mortgage rate: the nearest value that lifts the
 * verdict a band, and the nearest that drops it one. A lever is left out
 * when no move inside SENSITIVITY_RANGE changes the rating.
 */
export function findVerdictChanges(assumptions: PropertyAssumptions, basis: ValuationBasis): VerdictChange[] {
  const currentRank = RATING_RANK[assessProperty(assumptions, basis).assessment.rating];
  const changes: VerdictChange[] = [];

  for (const favourable of [1, -1] as const) {
    for (const search of leverSearches(assumptions)) {
      const ratingAt = (index: number): AssessmentRating =>
        assessProperty({ ...assumptions, [search.key]: search.valueAt(index, favourable) }, basis).assessment.rating;
      const step = firstChangedStep(search.steps, (index) =>
        favourable === 1 ? RATING_RANK[ratingAt(index)] > currentRank : RATING_RANK[ratingAt(index)] < currentRank,
      );
      if (step === null) continue;
      changes.push({
        lever: search.lever,
        direction: favourable === 1 ? "improves" : "weakens",
        currentValue: assumptions[search.key],
        thresholdValue: search.valueAt(step, favourable),
        previousValue: step === 1 ? assumptions[search.key] : search.valueAt(step - 1, favourable),
        resultingRating: ratingAt(step),
      });
    }
  }
  return changes;
}
