/**
 * lib/advisor/questions.ts
 *
 * The questions the advisor can answer: how each reads with its number in
 * place, how they are grouped, and which ones follow naturally from which.
 */

import { pointsText, resolveParams, yearsText } from "./params";
import type { AdvisorQuestion, QuestionId, QuestionParams } from "./types";

type ParamContext = Parameters<typeof resolveParams>[2];

export interface QuestionGroup {
  title: string;
  ids: readonly QuestionId[];
}

export const QUESTION_GROUPS: readonly QuestionGroup[] = [
  { title: "What it is worth", ids: ["value", "value_change", "comparables"] },
  { title: "Rent and equity", ids: ["rent", "equity"] },
  { title: "If things change", ids: ["sell_later", "price_change", "rate_change"] },
  { title: "Improving it", ids: ["kitchen", "renovation_plan"] },
  { title: "Deciding", ids: ["sell_or_rent", "verdict", "before_buying"] },
];

const direction = (value: number, up: string, down: string): string => (value < 0 ? down : up);

const TITLES: Record<QuestionId, (params: QuestionParams) => string> = {
  value: () => "What is my home worth now?",
  value_change: () => "Has the value changed since the last valuation?",
  comparables: () => "Which homes are most similar home to mine?",
  rent: () => "What rent could I get, and what does it leave each month?",
  equity: ({ years = 0 }) => `How much equity might I have in ${yearsText(years)}?`,
  sell_later: ({ years = 0 }) => `What happens if I sell in ${yearsText(years)}?`,
  price_change: ({ percent = 0 }) => `What if prices ${direction(percent, "rise", "fall")} ${Math.abs(percent)}%?`,
  rate_change: ({ points = 0 }) => `What if my mortgage rate goes ${direction(points, "up", "down")} by ${pointsText(points)}?`,
  kitchen: () => "Is renovating my kitchen worth it?",
  renovation_plan: () => "Does my renovation plan pay for itself?",
  sell_or_rent: () => "Should I sell or rent it out?",
  verdict: () => "What would change the verdict?",
  before_buying: () => "What should I check before buying another property?",
};

/** The question in words, with the number it will really use. */
export function questionTitle({ id, params }: AdvisorQuestion, context: ParamContext): string {
  return TITLES[id](resolveParams(id, params, context).params);
}

const FOLLOW_UPS: Record<QuestionId, readonly QuestionId[]> = {
  value: ["comparables", "value_change", "equity"],
  value_change: ["value", "price_change", "equity"],
  comparables: ["value", "verdict", "rent"],
  rent: ["rate_change", "sell_or_rent", "verdict"],
  equity: ["sell_later", "price_change", "sell_or_rent"],
  sell_later: ["equity", "price_change", "sell_or_rent"],
  price_change: ["equity", "sell_later", "value"],
  rate_change: ["rent", "verdict", "sell_or_rent"],
  kitchen: ["renovation_plan", "value", "sell_later"],
  renovation_plan: ["kitchen", "sell_later", "value"],
  sell_or_rent: ["rent", "sell_later", "price_change"],
  verdict: ["rent", "comparables", "rate_change"],
  before_buying: ["equity", "rent", "verdict"],
};

/** Three related questions. The years asked about carry over to one that takes years too. */
export function followUpsFor({ id, params }: AdvisorQuestion): AdvisorQuestion[] {
  const years = params.years;
  return FOLLOW_UPS[id].map((next) => ({ id: next, params: years !== undefined && (next === "equity" || next === "sell_later") ? { years } : {} }));
}
