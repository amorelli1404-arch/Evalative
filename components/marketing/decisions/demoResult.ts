// components/marketing/decisions/demoResult.ts
//
// The sample answer, from the same engine as every other
// figure on the page (lib/mockEvaluation.ts via lib/marketingSamples.ts), and
// the figure it depends on most (lib/decisionInsight.ts) for the same home.

import { rentVsBuyInsight, renovateOrWaitInfluence, sellVsRentInsight, type Influence } from "../../../lib/decisionInsight";
import { computeMockEvaluation } from "../../../lib/mockEvaluation";
import { SAMPLES } from "../../../lib/marketingSamples";
import { DEFAULT_ASSUMPTIONS as A, REINVESTMENT_RETURN_PERCENT, toCapitalInputs } from "../../../lib/premiumTypes";
import type { EvaluationOutput, FormattedCard } from "../../../lib/types";
import { toCardContent, type SampleCardContent } from "../SampleEvaluations";
import type { Goal } from "./decisions";
import type { KitchenAge } from "./KitchenQuestion";

const usd = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;
const MONTHS = A.holdingYears * 12;

/** The fixed inputs behind every answer here, in short. */
export const SAMPLE_FACTS: [string, string][] = [
  ["Home value", usd(A.homeValue)],
  ["Size", `${A.livingAreaSqft.toLocaleString("en-US")} sq ft`],
  ["Rent", `${usd(A.monthlyRent)}/mo`],
  ["Mortgage rate", `${A.interestRatePercent}%, ${A.loanTermYears}-yr`],
  ["Down payment", `${A.downPaymentPercent}%`],
  ["Time you own it", `${A.holdingYears} years`],
];

const CAPITAL_INPUTS: [string, string][] = [
  ["Home value", usd(A.homeValue)],
  ["Rent", `${usd(A.monthlyRent)}/mo`],
  ["Mortgage", `${A.interestRatePercent}%, ${A.loanTermYears}-year loan, ${A.downPaymentPercent}% down`],
  ["Monthly cost of owning", `${usd(toCapitalInputs(A).monthlyOwnCost)} (loan payment, property tax, insurance, upkeep)`],
  ["Property tax", `${A.annualPropertyTaxPercent}% a year`],
  ["Insurance", `${usd(A.annualInsurance)} a year`],
  ["Upkeep", `${A.annualMaintenancePercent}% of value a year`],
  ["Rise in home prices", `${A.annualAppreciationPercent}% a year`],
  ["Selling costs", `${A.sellingCostPercent}% of the sale price`],
  ["Time you own it", `${A.holdingYears} years`],
];

// Engine strings are plain text today; strip any leading emoji or symbol
// defensively so the sheet never shows one.
const LEADING_SYMBOLS = new RegExp("^[\\p{Extended_Pictographic}\\p{Emoji_Presentation}\\uFE0F\\u200D\\s]+", "u");
const clean = (s: string) => s.replace(LEADING_SYMBOLS, "").trim();

export interface DemoResult {
  goal: Goal;
  project: string | null;
  content: SampleCardContent;
  influence: Influence;
  inputs: [string, string][];
  formula: string[];
}

function cleanContent(c: SampleCardContent): SampleCardContent {
  return { ...c, verdict: clean(c.verdict), reason: clean(c.reason), next: clean(c.next), numberCaption: clean(c.numberCaption) };
}

/** `kitchen`: when it was last updated. Only a renovation reads it. */
export function buildResult(goal: Goal, kitchen?: KitchenAge): DemoResult {
  if (goal === "sell_vs_rent" || goal === "rent_vs_buy") {
    const formula =
      goal === "rent_vs_buy"
        ? [
            `Cost of renting = monthly rent × ${MONTHS} months, minus what your down payment and each month's saving could earn at an assumed ${REINVESTMENT_RETURN_PERCENT}% a year.`,
            `Cost of buying = monthly cost of owning × ${MONTHS} months, minus the part of the loan you repay and the home's expected rise in value, plus the cost of selling at the end.`,
            "The answer is whichever costs less. The number is the gap between them.",
            "Not counted here: closing costs, rent increases and taxes on what your savings earn.",
          ]
        : [
            `If you sell: the sale price after selling costs and the loan, invested at an assumed ${REINVESTMENT_RETURN_PERCENT}% a year.`,
            `If you rent it out: (rent − monthly cost of owning) × ${MONTHS} months, plus the home's expected value at the end, minus the loan you still owe and the cost of selling then.`,
            "The answer is whichever leaves you with more. The number is the gap between them.",
            "Not counted here: months without a tenant, a property manager's fee, rent increases, and taxes on the rent or the sale.",
          ];
    const influence = goal === "rent_vs_buy" ? rentVsBuyInsight(A) : sellVsRentInsight(A);
    return { goal, project: null, content: cleanContent(toCardContent(SAMPLES[goal])), influence, inputs: CAPITAL_INPUTS, formula };
  }

  const category = kitchen === "never_updated" ? "major_kitchen_remodel" : "minor_kitchen_remodel";
  const { evaluation, card } = computeMockEvaluation(category);
  const cost = evaluation.cost_estimate ?? 0;
  const value = evaluation.value_added ?? 0;
  const project = category === "major_kitchen_remodel" ? "Major kitchen remodel" : "Minor kitchen remodel";
  const content = category === "minor_kitchen_remodel" ? toCardContent(SAMPLES.renovation_evaluation) : renovationContent(evaluation, card);
  return {
    goal,
    project,
    content: cleanContent(content),
    influence: renovateOrWaitInfluence({ renovationCost: cost, valueAdded: value }),
    inputs: [
      ["Project", project],
      ["Estimated cost", usd(cost)],
      ["Value added", usd(value)],
      ["Comes back", `${evaluation.roi_percent}%`],
    ],
    formula: [
      "Value added = project cost × the share that comes back when you sell × a local price factor. Both are sample figures.",
      "Comes back = value added ÷ project cost. Above 100%, you get back more than you spent.",
    ],
  };
}

function renovationContent(evaluation: EvaluationOutput, card: FormattedCard): SampleCardContent {
  const cost = evaluation.cost_estimate ?? 0;
  const value = evaluation.value_added ?? 0;
  return {
    verdict: evaluation.verdict === "renovate_now" ? SAMPLES.renovation_evaluation.verdict : "Waiting looks better",
    number: `${evaluation.roi_percent}%`,
    numberCaption: `of the ${usd(cost)} cost comes back as home value (${usd(value)})`,
    reason: card.reason_text,
    next: card.next_step,
  };
}
