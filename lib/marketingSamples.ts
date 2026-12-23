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
    verdict: "The kitchen can pay off",
    number: `${evaluation.roi_percent}%`,
    numberCaption: `of the ${usd(cost)} cost comes back as home value (${usd(value)})`,
    reason: `A small kitchen update often brings back most of its cost when you sell. This sample assumes a higher-priced area, so a little more than the cost comes back. The dashboard uses the US average, about ${Math.round(NATIONAL_RECOUP_RATE.minor_kitchen_remodel * 100)}%, and also counts selling costs and the months of work, so its answer can differ.`,
    next: `Get two or three written quotes from contractors, and try to stay near the ${usd(cost)} this estimate assumes.`,
    confidence: Math.round(evaluation.confidence_score * 100),
  };
}

/** A better result in the end can still cost money every month: the reason has to say so. */
const SHORTFALL =
  sellVsRentBreakdown(toCapitalInputs(DEFAULT_ASSUMPTIONS)).rentalCashFlow < 0
    ? " But the rent in this sample doesn't cover all the costs, so you'd add money every month."
    : "";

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
        ? "Selling and investing the money is expected to leave you with more than renting the home out, after counting the loan, the rent, the costs and the rise in home prices."
        : `Renting it out is expected to leave you with more than selling now, mostly because the home gains value.${SHORTFALL}`,
      next: sell
        ? "Ask two or three local agents what your home would sell for before you decide."
        : "Ask a local property manager what the home would really rent for.",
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
      ? `Buying comes out about ${usd(advantage)} cheaper over ${years} years, after counting the rise in home prices, the loan you pay down and the cost of selling later.`
      : `Renting comes out about ${usd(advantage)} cheaper over ${years} years, once the costs of owning are counted.`,
    next: buy ? "Get pre-approved by a lender, so you know your real rate before you make an offer." : "Look at this again when mortgage rates or local prices change.",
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
