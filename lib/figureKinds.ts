/**
 * lib/figureKinds.ts
 *
 * The four kinds of figure the dashboard shows, under one name each. The same
 * words stand beside a figure, in the key that explains them and in the
 * report, so a sample can never pass for a fact.
 */

import type { InputProvenance } from "./scenarioCompare";

export type FigureKind = "sample" | "yours" | "estimate" | "external";

export interface FigureKindCopy {
  label: string;
  meaning: string;
}

export const FIGURE_KINDS: Record<FigureKind, FigureKindCopy> = {
  sample: { label: "Sample data", meaning: "Made up for our sample home, to show how the dashboard works. Never a real address, listing or sale." },
  yours: { label: "Your figure", meaning: "You typed it in." },
  estimate: { label: "Estimate", meaning: "Worked out from the other figures, or a starting value we filled in. Check it for your own home." },
  external: { label: "External data", meaning: "From a named outside source. You only see this on a home that is connected to one." },
};

/** The order they are explained in. */
export const FIGURE_KIND_ORDER: readonly FigureKind[] = ["sample", "yours", "estimate", "external"];

/** What to call an input, from where its value came from and whether the home is the sample. */
export function figureKindOf(provenance: InputProvenance, isSampleHome: boolean): FigureKind {
  if (provenance === "your assumption") return "yours";
  if (provenance === "market data") return "external";
  return isSampleHome ? "sample" : "estimate";
}

/** The same for a figure worked out from others: as made up as the sample it rests on, and an estimate once anything else went in. */
export function workedOutKindOf(sources: readonly InputProvenance[], isSampleHome: boolean): FigureKind {
  return isSampleHome && sources.every((source) => source === "model estimate") ? "sample" : "estimate";
}

/** The views that work something out from the figures, and so explain them at the foot of the page. */
const VIEWS_WITH_FIGURES: readonly string[] = [
  "overview", "valuation", "cma", "financial", "rental", "compare", "market_intelligence",
  "neighborhood", "micro_market", "simulator", "renovation", "evaluate", "capital_decision",
];

export const hasFigureGuide = (view: string): boolean => VIEWS_WITH_FIGURES.includes(view);

export interface FigureSource {
  figure: string;
  where: string;
}

/** Where a homeowner can look up a figure they can rely on. Places and papers, never a figure. */
export const FIGURE_SOURCES: readonly FigureSource[] = [
  { figure: "Home value", where: "An appraisal, or a local agent's comparison with homes that sold nearby in the last six months." },
  { figure: "Monthly rent", where: "What similar homes nearby are rented for today. A local property manager can tell you." },
  { figure: "Mortgage rate and fees", where: "A Loan Estimate, the standard form every lender must give you after you apply." },
  { figure: "What you still owe", where: "Your latest mortgage statement." },
  { figure: "Property tax", where: "Your tax bill, or the county assessor's website." },
  { figure: "Insurance and HOA fees", where: "Your policy, and the association's yearly statement." },
  { figure: "Upkeep", where: "What you spent on repairs over the last few years, or a home inspector's report." },
  { figure: "Home price growth", where: "The House Price Index of the Federal Housing Finance Agency. It's free and covers most metro areas." },
  { figure: "Selling costs", where: "The listing agreement of a local agent, plus the closing costs it names." },
  { figure: "Renovation cost", where: "Written quotes from two or three contractors." },
];
