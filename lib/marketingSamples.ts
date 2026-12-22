import { NATIONAL_RECOUP_RATE, computeMockCapitalEvaluation, computeMockEvaluation } from "./mockEvaluation";
import { DEFAULT_ASSUMPTIONS } from "./premiumTypes";

/**
 * lib/marketingSamples.ts
 *
 * The single source of truth for every sample figure on the marketing pages.
 * Each number is computed by the same demo engine the interactive demo runs
 * (lib/mockEvaluation.ts), on the same sample home, so a visitor who tries
 * the demo gets exactly the verdicts the homepage shows. Nothing here may be
 * hard-coded: marketingSamples.test.ts checks it against the engine.
 */

export type SampleDecision = "renovation_evaluation" | "sell_vs_rent" | "rent_vs_buy";

export interface MarketingSample {
  id: SampleDecision;
  tab: string;
  place: string;
  verdict: string;
  /** Headline figure, e.g. "+$80,755" or "108%". */
  number: string;
  numberCaption: string;
  reason: string;
  next: string;
  /** 0-100. */
  confidence: number;
}

const usd = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;

export const SAMPLE_HOME = {
  label: "Sample home",
  value: DEFAULT_ASSUMPTIONS.homeValue,
  years: DEFAULT_ASSUMPTIONS.holdingYears,
  summary: `${usd(DEFAULT_ASSUMPTIONS.homeValue)} home, ${DEFAULT_ASSUMPTIONS.interestRatePercent}% rate, ${DEFAULT_ASSUMPTIONS.holdingYears}-year horizon`,
};

function renovationSample(): MarketingSample {
  const { evaluation } = computeMockEvaluation("minor_kitchen_remodel");
  const cost = evaluation.cost_estimate ?? 0;
  const value = evaluation.value_added ?? 0;
  return {
    id: "renovation_evaluation",
    tab: "Renovate or wait",
    place: SAMPLE_HOME.label,
    verdict: "Renovate the kitchen now",
    number: `${evaluation.roi_percent}%`,
    numberCaption: `of the ${usd(cost)} cost comes back as home value (${usd(value)})`,
    reason: `A minor kitchen remodel typically recovers most of its cost; in this sample market, prices run above the national baseline, which lifts the return past 100%. At national averages, which the sample dashboards use, it returns about ${Math.round(NATIONAL_RECOUP_RATE.minor_kitchen_remodel * 100)}%.`,
    next: `Get two or three written contractor quotes and keep the project near the ${usd(cost)} this estimate assumes.`,
    confidence: Math.round(evaluation.confidence_score * 100),
  };
}

function capitalSample(goal: "sell_vs_rent" | "rent_vs_buy"): MarketingSample {
  const { evaluation } = computeMockCapitalEvaluation(goal);
  const advantage = evaluation.value_added ?? 0;
  const years = SAMPLE_HOME.years;
  const confidence = Math.round(evaluation.confidence_score * 100);
  if (goal === "sell_vs_rent") {
    const sell = evaluation.verdict === "sell";
    return {
      id: "sell_vs_rent",
      tab: "Sell or rent",
      place: SAMPLE_HOME.label,
      verdict: sell ? "Sell and reinvest" : "Rent it out",
      number: `+${usd(advantage)}`,
      numberCaption: sell ? `ahead of renting it out, over ${years} years` : `ahead of selling, over ${years} years`,
      reason: sell
        ? "Selling and reinvesting the proceeds is projected to net more than renting it out once the loan, rent, costs, appreciation and selling costs are counted."
        : "Renting it out is projected to net more than selling once the loan, rent, costs, appreciation and selling costs are counted.",
      next: sell
        ? "Ask two or three local agents for a listing-price opinion before you decide."
        : "Get a rental estimate from a local property manager to confirm the rent assumption.",
      confidence,
    };
  }
  const buy = evaluation.verdict === "buy";
  return {
    id: "rent_vs_buy",
    tab: "Rent or buy",
    place: SAMPLE_HOME.label,
    verdict: buy ? "Buying is favored" : "Renting is favored",
    number: `+${usd(advantage)}`,
    numberCaption: buy ? `ahead of renting, over ${years} years` : `ahead of buying, over ${years} years`,
    reason: buy
      ? `Buying saves an estimated ${usd(advantage)} over ${years} years after appreciation, the loan you repay and eventual selling costs.`
      : `Renting saves an estimated ${usd(advantage)} over ${years} years once the costs of owning are counted.`,
    next: buy ? "Get pre-approved so you know your real rate before you make an offer." : "Revisit this when rates or local prices move.",
    confidence,
  };
}

export const SAMPLES: Record<SampleDecision, MarketingSample> = {
  rent_vs_buy: capitalSample("rent_vs_buy"),
  sell_vs_rent: capitalSample("sell_vs_rent"),
  renovation_evaluation: renovationSample(),
};

/** Tab order used on the homepage. */
export const SAMPLE_ORDER: SampleDecision[] = ["rent_vs_buy", "sell_vs_rent", "renovation_evaluation"];
