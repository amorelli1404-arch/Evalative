// components/marketing/decisions/demoResult.ts
//
// The verdict of the interactive sample, from the same engine as every other
// figure on the page (lib/mockEvaluation.ts via lib/marketingSamples.ts).

import { computeMockCapitalEvaluation, computeMockEvaluation } from "../../../lib/mockEvaluation";
import { SAMPLES } from "../../../lib/marketingSamples";
import { DEFAULT_ASSUMPTIONS as A, REINVESTMENT_RETURN_PERCENT, toCapitalInputs } from "../../../lib/premiumTypes";
import type { ConditionSurveyAnswers, EvaluationOutput, FormattedCard } from "../../../lib/types";
import { toCardContent, type SampleCardContent } from "../SampleEvaluations";
import type { Goal } from "./decisions";

const usd = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;
const MONTHS = A.holdingYears * 12;

/** The fixed inputs behind every verdict in the demo, in short. */
export const SAMPLE_FACTS: [string, string][] = [
  ["Home value", usd(A.homeValue)],
  ["Size", `${A.livingAreaSqft.toLocaleString("en-US")} sq ft`],
  ["Market rent", `${usd(A.monthlyRent)}/mo`],
  ["Rate", `${A.interestRatePercent}%, ${A.loanTermYears}-yr`],
  ["Down payment", `${A.downPaymentPercent}%`],
  ["Horizon", `${A.holdingYears} years`],
];

const CAPITAL_INPUTS: [string, string][] = [
  ["Home value", usd(A.homeValue)],
  ["Market rent", `${usd(A.monthlyRent)}/mo`],
  ["Rate", `${A.interestRatePercent}%, ${A.loanTermYears}-year loan, ${A.downPaymentPercent}% down`],
  ["Monthly cost of owning", `${usd(toCapitalInputs(A).monthlyOwnCost)} (loan payment, property tax, insurance, upkeep)`],
  ["Property tax", `${A.annualPropertyTaxPercent}% a year`],
  ["Insurance", `${usd(A.annualInsurance)} a year`],
  ["Upkeep", `${A.annualMaintenancePercent}% of value a year`],
  ["Price growth", `${A.annualAppreciationPercent}% a year`],
  ["Selling costs", `${A.sellingCostPercent}% of the sale price`],
  ["Horizon", `${A.holdingYears} years`],
];

// Engine strings are plain text today; strip any leading emoji or symbol
// defensively so the sheet never shows one.
const LEADING_SYMBOLS = new RegExp("^[\\p{Extended_Pictographic}\\p{Emoji_Presentation}\\uFE0F\\u200D\\s]+", "u");
const clean = (s: string) => s.replace(LEADING_SYMBOLS, "").trim();

export interface DemoResult {
  goal: Goal;
  project: string | null;
  content: SampleCardContent;
  inputs: [string, string][];
  formula: string[];
}

function cleanContent(c: SampleCardContent): SampleCardContent {
  return { ...c, verdict: clean(c.verdict), reason: clean(c.reason), next: clean(c.next), numberCaption: clean(c.numberCaption) };
}

export function buildResult(goal: Goal, answers: ConditionSurveyAnswers): DemoResult {
  if (goal === "sell_vs_rent" || goal === "rent_vs_buy") {
    const { evaluation } = computeMockCapitalEvaluation(goal);
    const confidence = Math.round(evaluation.confidence_score * 100);
    const formula =
      goal === "rent_vs_buy"
        ? [
            `Cost of renting = monthly rent × ${MONTHS} months.`,
            `Cost of buying = monthly cost of owning × ${MONTHS} months, minus the part of the loan you repay and the home's projected gain in value, plus selling costs at the end.`,
            "The verdict goes to whichever costs less; the number is the gap between them.",
          ]
        : [
            `Sell path = sale price after selling costs and the loan, reinvested at an assumed ${REINVESTMENT_RETURN_PERCENT}% a year.`,
            `Rent-out path = (rent − monthly cost of owning) × ${MONTHS} months, plus the home's projected value at the end, less the loan still owed and selling costs then.`,
            "The verdict goes to whichever path ends with more; the number is the gap between them.",
          ];
    return { goal, project: null, content: cleanContent({ ...toCardContent(SAMPLES[goal]), confidence }), inputs: CAPITAL_INPUTS, formula };
  }

  const category = answers.kitchen_condition === "never_updated" ? "major_kitchen_remodel" : "minor_kitchen_remodel";
  const { evaluation, card } = computeMockEvaluation(category);
  const confidence = Math.round(evaluation.confidence_score * 100);
  const cost = evaluation.cost_estimate ?? 0;
  const value = evaluation.value_added ?? 0;
  const project = category === "major_kitchen_remodel" ? "Major kitchen remodel" : "Minor kitchen remodel";
  const content: SampleCardContent =
    category === "minor_kitchen_remodel"
      ? { ...toCardContent(SAMPLES.renovation_evaluation), confidence }
      : renovationContent(evaluation, card, confidence);
  return {
    goal,
    project,
    content: cleanContent(content),
    inputs: [
      ["Project", project],
      ["Estimated cost", usd(cost)],
      ["Value added", usd(value)],
      ["Return", `${evaluation.roi_percent}%`],
    ],
    formula: [
      "Value added = project cost × the share of cost this kind of project typically recovers × a sample local price multiplier.",
      "Return = value added ÷ project cost.",
    ],
  };
}

function renovationContent(evaluation: EvaluationOutput, card: FormattedCard, confidence: number): SampleCardContent {
  const cost = evaluation.cost_estimate ?? 0;
  const value = evaluation.value_added ?? 0;
  return {
    verdict: card.verdict_line,
    number: `${evaluation.roi_percent}%`,
    numberCaption: `of the ${usd(cost)} cost comes back as home value (${usd(value)})`,
    reason: card.reason_text,
    next: card.next_step,
    confidence,
  };
}
