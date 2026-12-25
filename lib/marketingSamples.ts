import { NATIONAL_RECOUP_RATE, computeMockCapitalEvaluation, computeMockEvaluation } from "./mockEvaluation";
import { DEFAULT_ASSUMPTIONS, sellVsRentBreakdown, toCapitalInputs } from "./premiumTypes";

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
  /** Headline figure, e.g. "+$35,917" or "108%". */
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
  summary: `${usd(DEFAULT_ASSUMPTIONS.homeValue)} home, ${DEFAULT_ASSUMPTIONS.interestRatePercent}% rate, kept for ${DEFAULT_ASSUMPTIONS.holdingYears} years`,
};

function renovationSample(): MarketingSample {
  const { evaluation } = computeMockEvaluation("minor_kitchen_remodel");
  const cost = evaluation.cost_estimate ?? 0;
  const value = evaluation.value_added ?? 0;
  return {
    id: "renovation_evaluation",
    tab: "Renovate or wait",
    place: SAMPLE_HOME.label,
    verdict: "Renovating can pay off",
    number: `${evaluation.roi_percent}%`,
    numberCaption: `of the ${usd(cost)} cost comes back as home value (${usd(value)})`,
    reason: `This sample assumes a higher-priced area, so a little more than the cost comes back. The dashboard uses the US average, about ${Math.round(NATIONAL_RECOUP_RATE.minor_kitchen_remodel * 100)}%, and also counts selling costs and the months of work, so its answer can differ.`,
    next: `Get two or three written quotes from contractors, and try to stay near the ${usd(cost)} this estimate assumes.`,
    confidence: Math.round(evaluation.confidence_score * 100),
  };
}

/** A better result in the end can still cost money every month: the reason has to say so. */
const SHORTFALL =
  sellVsRentBreakdown(toCapitalInputs(DEFAULT_ASSUMPTIONS)).rentalCashFlow < 0
    ? " But the rent doesn't cover all the costs, so you'd add money every month."
    : "";

/** Both money answers depend on home prices the most: the dashboard gives the same step (lib/decisionInsight.ts, checked by the test). */
const CHECK_GROWTH = "Ask a local agent how much home prices nearby rise in an average year.";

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
      numberCaption: sell ? `better off than renting it out, over ${years} years` : `better off than selling, over ${years} years`,
      reason: sell
        ? "The sale money, invested, is expected to grow to more than the rent and the rise in home prices would leave you."
        : `The home is expected to keep gaining value while you rent it out.${SHORTFALL}`,
      next: CHECK_GROWTH,
      confidence,
    };
  }
  const buy = evaluation.verdict === "buy";
  return {
    id: "rent_vs_buy",
    tab: "Rent or buy",
    place: SAMPLE_HOME.label,
    verdict: buy ? "Buying comes out ahead" : "Renting comes out ahead",
    number: `+${usd(advantage)}`,
    numberCaption: buy ? `better off than renting, over ${years} years` : `better off than buying, over ${years} years`,
    reason: buy
      ? "Once the rise in home prices, the loan you pay down and the cost of selling later are counted, owning costs less than renting. That holds even if you kept renting and invested the money you save."
      : "Once the loan, the upkeep and the cost of selling later are counted, the rent comes to less.",
    next: CHECK_GROWTH,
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
