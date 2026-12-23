import type { EvaluationOutput, FormattedCard } from "./types";
import {
  calculateRentVsBuy,
  calculateSellVsRent,
  toCapitalInputs,
  DEFAULT_ASSUMPTIONS,
  type CapitalDecisionInputs,
} from "./premiumTypes";

export const NATIONAL_BASELINE_COST: Record<string, number> = {
  minor_kitchen_remodel: 28000,
  major_kitchen_remodel: 82000,
  bathroom_remodel: 25000,
};

export const NATIONAL_RECOUP_RATE: Record<string, number> = {
  minor_kitchen_remodel: 0.96,
  major_kitchen_remodel: 0.58,
  bathroom_remodel: 0.71,
};

export const LOCAL_MARKET_MULTIPLIER = 1.13;

export function computeMockEvaluation(
  category: string,
  budgetOverride?: number | null
): { evaluation: EvaluationOutput; card: FormattedCard } {
  const cost = budgetOverride && budgetOverride > 0 ? budgetOverride : NATIONAL_BASELINE_COST[category] ?? NATIONAL_BASELINE_COST.minor_kitchen_remodel;
  const recoupRate = NATIONAL_RECOUP_RATE[category] ?? NATIONAL_RECOUP_RATE.minor_kitchen_remodel;
  const valueAdded = Math.round(cost * recoupRate * LOCAL_MARKET_MULTIPLIER);
  const roiPercent = Math.round((valueAdded / cost) * 100);

  let verdict: EvaluationOutput["verdict"];
  let verdictLine: string;
  let reasonText: string;

  if (roiPercent >= 100) {
    verdict = "renovate_now";
    verdictLine = "Worth it right now";
    reasonText = "This sample assumes higher local prices, which lifts what comes back above what the project costs.";
  } else if (roiPercent >= 70) {
    verdict = "wait";
    verdictLine = "Worth another look later";
    reasonText = "A good part of the cost comes back, but not all of it, so timing matters.";
  } else {
    verdict = "not_worth_it";
    verdictLine = "Not worth it right now";
    reasonText = "On average, a project this size doesn't bring back its full cost, even with this sample's higher local prices.";
  }

  const evaluation: EvaluationOutput = {
    scenario_type: "renovation_roi",
    verdict,
    confidence_score: 0.84,
    roi_percent: roiPercent,
    cost_estimate: cost,
    value_added: valueAdded,
    key_driver: "local_market_outpacing_national_recoup",
    data_freshness_days: 0,
    breakeven_years: null,
    projected_value_at_holding_period: null,
    calculation_version: "demo-1.0.0",
  };

  const card: FormattedCard = {
    verdict_line: verdictLine,
    number_line: `Est. $${valueAdded.toLocaleString("en-US")} value added vs. $${cost.toLocaleString("en-US")} cost (${roiPercent}% return)`,
    reason_text: reasonText,
    next_step: roiPercent >= 100 ? "Get two or three written quotes from contractors." : "Look at a smaller update first. In this sample, a minor remodel brings back more of its cost.",
    source_evaluation_calculation_version: "demo-1.0.0",
    ai_model_version: "demo_mock::no_llm",
    numeric_validation_passed: true,
  };

  return { evaluation, card };
}

// Same sample assumptions the dashboard opens with, so the homepage demo
// and the dashboard tell one consistent story.
const SAMPLE_CAPITAL_INPUTS: CapitalDecisionInputs = toCapitalInputs(DEFAULT_ASSUMPTIONS);

const CAPITAL_VERDICT_COPY: Record<
  "sell" | "rent_out" | "buy" | "continue_renting",
  { verdictLine: string; numberSuffix: string; keyDriver: string; nextStep: string }
> = {
  sell: {
    verdictLine: "Selling looks favorable",
    numberSuffix: "ahead by selling and reinvesting",
    keyDriver: "reinvested_sale_proceeds_outperform_rental_path",
    nextStep: "Ask 2-3 local agents for a listing-price opinion before you decide.",
  },
  rent_out: {
    verdictLine: "Renting it out looks favorable",
    numberSuffix: "ahead by renting it out",
    keyDriver: "rental_cash_flow_plus_appreciation_favors_holding",
    nextStep: "Get a rental estimate from a local property manager to confirm the rent assumption.",
  },
  buy: {
    verdictLine: "Buying looks favorable",
    numberSuffix: "ahead by buying",
    keyDriver: "buying_total_cost_favorable_over_holding_period",
    nextStep: "Get pre-approved so you know your real rate before making an offer.",
  },
  continue_renting: {
    verdictLine: "Renting looks favorable for now",
    numberSuffix: "ahead by continuing to rent",
    keyDriver: "renting_total_cost_favorable_or_comparable",
    nextStep: "Look at this again when mortgage rates or local prices change.",
  },
};

export function computeMockCapitalEvaluation(
  goal: "sell_vs_rent" | "rent_vs_buy"
): { evaluation: EvaluationOutput; card: FormattedCard } {
  const result = goal === "sell_vs_rent" ? calculateSellVsRent(SAMPLE_CAPITAL_INPUTS) : calculateRentVsBuy(SAMPLE_CAPITAL_INPUTS);

  let verdict: "sell" | "rent_out" | "buy" | "continue_renting";
  if (goal === "sell_vs_rent") {
    verdict = result.recommendedAction === "Rent it out" ? "rent_out" : "sell";
  } else {
    verdict = result.recommendedAction === "Buy" ? "buy" : "continue_renting";
  }
  const copy = CAPITAL_VERDICT_COPY[verdict];

  const evaluation: EvaluationOutput = {
    scenario_type: goal,
    verdict,
    confidence_score: result.confidenceScore / 100,
    roi_percent: null,
    cost_estimate: null,
    value_added: result.netAdvantage,
    key_driver: copy.keyDriver,
    data_freshness_days: 0,
    breakeven_years: null,
    projected_value_at_holding_period: null,
    calculation_version: "demo-1.0.0",
  };

  const card: FormattedCard = {
    verdict_line: copy.verdictLine,
    number_line: `Est. $${result.netAdvantage.toLocaleString("en-US")} ${copy.numberSuffix} over ${SAMPLE_CAPITAL_INPUTS.holdingYears} years`,
    reason_text: result.reasoning,
    next_step: copy.nextStep,
    source_evaluation_calculation_version: "demo-1.0.0",
    ai_model_version: "demo_mock::no_llm",
    numeric_validation_passed: true,
  };

  return { evaluation, card };
}
