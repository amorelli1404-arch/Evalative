/**
 * lib/quickTour.ts
 *
 * The homepage's quick tour as data: its four steps and their words, the
 * figures typed in on step two, and the answer to them. The figures are the
 * ones the sample dashboard starts with and the answers come from its own
 * formulas (lib/decisions.ts), so the tour ends on the very answer the
 * dashboard then opens with. Nothing here states a result.
 */

import type { AssumptionKey } from "./assumptionStorage";
import { DECISION_FIGURES } from "./decisionFigures";
import { GUIDE_OPTIONS } from "./decisionGuide";
import { refinanceInsight, renovateVsSellInsight, rentVsBuyInsight, sellVsRentInsight, type DecisionInsight } from "./decisionInsight";
import {
  decideRefinance,
  decideRenovateVsSell,
  decideRentVsBuy,
  decideSellVsRent,
  refinanceInputsFrom,
  refinanceInputsWith,
  renovateVsSellInputsFrom,
  type DecisionId,
  type DecisionReport,
} from "./decisions";
import { figureKindOf, type FigureKind } from "./figureKinds";
import { RENOVATION_ORIGIN, refinanceFigureKind, renovationFigureKind, type RefinanceField, type RenovationField } from "./ownFigures";
import { DEFAULT_ASSUMPTIONS } from "./premiumTypes";
import { classifyAssumptions } from "./scenarioCompare";

export interface TourStep {
  title: string;
  /** One or two short sentences. */
  text: string;
}

export const TOUR_STEPS: readonly TourStep[] = [
  { title: "Choose a decision", text: "Evalative compares both sides of a big home decision. Pick one." },
  { title: "Enter your numbers", text: "These figures belong to a sample home. Type over any of them." },
  { title: "See the result", text: "The better option, how far ahead it is, and why." },
  { title: "Explore your dashboard", text: "Move the slider. The answer and all three scenarios follow." },
];

/** What the report is: true for each of the four decisions, so it promises none of them in it. */
export const TOUR_REPORT_NOTE = "Your report puts the home's numbers and risks on paper. Print it or save it as a PDF.";

/** The dashboard's own opening question, without the page that shows all four at once. */
export const TOUR_DECISIONS = GUIDE_OPTIONS.flatMap(({ choice, label }) => (choice === "all" ? [] : [{ id: choice, label }]));

/** What the visitor has typed or moved, by the figure's name. Everything else is the sample's. */
export type TourEdits = Readonly<Record<string, number>>;

export interface TourField {
  key: string;
  label: string;
  step: number;
  min: number;
  max?: number;
}

export interface TourLever {
  key: string;
  label: string;
  step: number;
  min: number;
  max: number;
  say: (value: number) => string;
}

interface TourDecision {
  fields: readonly TourField[];
  lever: TourLever;
  /** Where figures come from that are not the sample home's. */
  note?: string;
}

const usd = (value: number): string => `$${Math.round(value).toLocaleString("en-US")}`;
const percent = (value: number): string => `${Math.round(value * 1000) / 1000}%`;
const years = (value: number): string => `${value} ${value === 1 ? "year" : "years"}`;

/** The four figures of the two decisions that share the home's own model, under the names the dashboard gives them there. */
function homeFields(id: "rent_vs_buy" | "sell_vs_rent"): readonly TourField[] {
  const labels = DECISION_FIGURES[id].labels ?? {};
  return [
    { key: "homeValue", label: labels.homeValue ?? "Home value ($)", step: 5000, min: 0 },
    { key: "monthlyRent", label: labels.monthlyRent ?? "Monthly rent ($)", step: 50, min: 0 },
    { key: "interestRatePercent", label: labels.interestRatePercent ?? "Interest rate (%)", step: 0.125, min: 0, max: 25 },
    { key: "holdingYears", label: labels.holdingYears ?? "Years you would keep it", step: 1, min: 1, max: 40 },
  ];
}

const LEVER_LABELS = DECISION_FIGURES.sell_vs_rent.labels ?? {};

export const TOUR: Record<DecisionId, TourDecision> = {
  rent_vs_buy: {
    fields: homeFields("rent_vs_buy"),
    lever: { key: "holdingYears", label: LEVER_LABELS.holdingYears ?? "Years you would keep it", step: 1, min: 1, max: 20, say: years },
  },
  sell_vs_rent: {
    fields: homeFields("sell_vs_rent"),
    lever: { key: "annualAppreciationPercent", label: LEVER_LABELS.annualAppreciationPercent ?? "Home price growth (%/yr)", step: 0.1, min: -2, max: 8, say: percent },
  },
  renovate_vs_sell: {
    fields: [
      { key: "homeValue", label: DECISION_FIGURES.renovate_vs_sell.labels?.homeValue ?? "Home value today ($)", step: 5000, min: 0 },
      { key: "monthsOfWork", label: "Months of work", step: 1, min: 0, max: 36 },
      { key: "renovationCost", label: "Renovation cost ($)", step: 1000, min: 0 },
      { key: "valueAdded", label: "Value the work adds ($)", step: 1000, min: 0 },
    ],
    lever: { key: "valueAdded", label: "Value the work adds ($)", step: 1000, min: 0, max: 80_000, say: usd },
    note: "Cost and value are US averages for a small kitchen update.",
  },
  refinance: {
    fields: [
      { key: "balance", label: "Still owed ($)", step: 1000, min: 0 },
      { key: "yearsPlanned", label: "Years you plan to stay", step: 1, min: 1, max: 30 },
      { key: "currentRatePercent", label: "Current rate (%)", step: 0.125, min: 0, max: 25 },
      { key: "newRatePercent", label: "New rate (%)", step: 0.125, min: 0, max: 25 },
    ],
    lever: { key: "newRatePercent", label: "New rate (%)", step: 0.125, min: 3, max: 9, say: percent },
    note: "The new rate starts at your current one, until a lender quotes you another.",
  },
};

export interface TourAnswer {
  /** Any figure the answer was worked out from. */
  valueOf: (key: string) => number;
  report: DecisionReport;
  /** Null while a figure is missing and there is no answer to explain. */
  insight: DecisionInsight | null;
}

function answerFrom<Inputs extends object>(inputs: Inputs, decide: (inputs: Inputs) => DecisionReport, explain: (inputs: Inputs) => DecisionInsight): TourAnswer {
  const report = decide(inputs);
  return {
    valueOf: (key) => Number(inputs[key as keyof Inputs]),
    report,
    insight: report.status === "ok" ? explain(inputs) : null,
  };
}

const PROJECT = "kitchen_minor";
const NO_MARKET_DATA = { isSynced: false, marketValue: null, marketRatePercent: null, livingAreaSqft: null } as const;

/** What the dashboard calls the figure: the sample's, an estimate, or the visitor's own. */
export function tourFigureKind(id: DecisionId, key: string, edits: TourEdits): FigureKind {
  const provenance = classifyAssumptions({ ...DEFAULT_ASSUMPTIONS, ...edits }, NO_MARKET_DATA);
  if (id === "refinance") return refinanceFigureKind(key as RefinanceField, edits, provenance, true);
  if (key in RENOVATION_ORIGIN) return renovationFigureKind(key as RenovationField, edits, provenance, true);
  return figureKindOf(provenance[key as AssumptionKey], true);
}

/** The answer to a decision for the sample home with the visitor's figures on top, exactly as the dashboard would put them together. */
export function tourAnswer(id: DecisionId, edits: TourEdits): TourAnswer {
  switch (id) {
    case "rent_vs_buy":
      return answerFrom({ ...DEFAULT_ASSUMPTIONS, ...edits }, decideRentVsBuy, rentVsBuyInsight);
    case "sell_vs_rent":
      return answerFrom({ ...DEFAULT_ASSUMPTIONS, ...edits }, decideSellVsRent, sellVsRentInsight);
    case "renovate_vs_sell": {
      const home = { ...DEFAULT_ASSUMPTIONS, homeValue: edits.homeValue ?? DEFAULT_ASSUMPTIONS.homeValue };
      return answerFrom({ ...renovateVsSellInputsFrom(home, PROJECT), ...edits }, decideRenovateVsSell, renovateVsSellInsight);
    }
    case "refinance":
      return answerFrom(refinanceInputsWith(refinanceInputsFrom(DEFAULT_ASSUMPTIONS), edits), decideRefinance, refinanceInsight);
  }
}

/** The slider's ends around the figure it starts from, so that this figure is one of its steps and never beyond them. */
export function leverRange({ step, min, max }: Pick<TourLever, "step" | "min" | "max">, value: number): { min: number; max: number } {
  const tidy = (n: number) => Math.round(n * 1000) / 1000;
  const from = tidy(value - Math.floor(tidy((value - min) / step)) * step);
  return { min: Math.min(from, value), max: Math.max(tidy(from + Math.floor(tidy((max - from) / step)) * step), value) };
}

const digits = (value: number): string => String(value);

/** How many keys it takes to type the figures in. */
export const keysIn = (values: readonly number[]): number => values.reduce((sum, value) => sum + digits(value).length, 0);

/** The figures after `keys` key presses, one field after the other. NaN is a field nobody has typed in yet. */
export function typedAt(values: readonly number[], keys: number): number[] {
  return values.map((value, index) => {
    const before = keysIn(values.slice(0, index));
    const typed = digits(value).slice(0, Math.max(0, keys - before));
    return typed === "" ? NaN : Number(typed);
  });
}
