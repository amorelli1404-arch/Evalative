/**
 * lib/renovationProjects/figures.ts
 *
 * Adds up one project's costs and sets its quotes beside each other. A total
 * with nothing entered behind it is null, and a total that leaves something
 * out says how much was left out.
 */

import { PROJECT_LIMITS, type Quote, type RenovationProject } from "./types";

const toCents = (value: number): number => Math.round(value * 100) / 100;

function sumEntered(values: readonly (number | null)[]): number | null {
  const entered = values.filter((value): value is number => value !== null);
  return entered.length === 0 ? null : toCents(entered.reduce((sum, value) => sum + value, 0));
}

export interface ProjectSpending {
  itemCount: number;
  estimated: number | null;
  estimatedCount: number;
  actual: number | null;
  actualCount: number;
  /** Actual cost where there is one, the estimate where there is not. */
  projected: number | null;
  /** Items with neither figure, so in no total. */
  unpricedCount: number;
  /** Actual less estimated, over the items that have both; null when none do. */
  overrun: number | null;
  overrunCount: number;
  budget: number | null;
  /** Budget less what has been spent; negative when over. */
  remaining: number | null;
  /** Budget less the projected cost. */
  projectedRemaining: number | null;
  state: "no_budget" | "within" | "heading_over" | "over";
}

export function projectSpending({ items, budget }: Pick<RenovationProject, "items" | "budget">): ProjectSpending {
  const actual = sumEntered(items.map((item) => item.actual));
  const projected = sumEntered(items.map((item) => item.actual ?? item.estimated));
  const both = items.filter((item) => item.actual !== null && item.estimated !== null);
  const remaining = budget === null ? null : toCents(budget - (actual ?? 0));
  const projectedRemaining = budget === null || projected === null ? null : toCents(budget - projected);
  const isOver = remaining !== null && remaining < 0;
  const isHeadingOver = projectedRemaining !== null && projectedRemaining < 0;
  return {
    itemCount: items.length,
    estimated: sumEntered(items.map((item) => item.estimated)),
    estimatedCount: items.filter((item) => item.estimated !== null).length,
    actual,
    actualCount: items.filter((item) => item.actual !== null).length,
    projected,
    unpricedCount: items.filter((item) => item.actual === null && item.estimated === null).length,
    overrun: sumEntered(both.map((item) => (item.actual as number) - (item.estimated as number))),
    overrunCount: both.length,
    budget,
    remaining,
    projectedRemaining,
    state: budget === null ? "no_budget" : isOver ? "over" : isHeadingOver ? "heading_over" : "within",
  };
}

export interface QuoteRow {
  quote: Quote;
  isExpired: boolean;
  /** Null until two quotes have an amount: one quote has nothing to differ from. */
  fromLowest: number | null;
  fromEstimate: number | null;
  fromBudget: number | null;
}

export interface QuoteComparison {
  rows: QuoteRow[];
  pricedCount: number;
  /** Whether the notes describe the same work. "unstated": at least one quote has no note, so it cannot be told. */
  scope: "single" | "same" | "differ" | "unstated";
  /** The lowest amount belongs only to quotes that have run out. */
  isLowestExpired: boolean;
}

/** A note as a set of items, so order, case and spacing do not count as a difference. */
function scopeKey(note: string): string {
  const parts = note.toLowerCase().split(/[,;\n]|\.\s|\.$/).map((part) => part.replace(/\s+/g, " ").trim()).filter((part) => part !== "");
  return Array.from(new Set(parts)).sort().join("|");
}

const hasScopeNote = (quote: Quote): boolean => scopeKey(quote.includes) !== "" || scopeKey(quote.excludes) !== "";

function compareScope(quotes: readonly Quote[]): QuoteComparison["scope"] {
  if (quotes.length < 2) return "single";
  const noted = quotes.filter(hasScopeNote);
  const isDifferent = new Set(noted.map((quote) => `${scopeKey(quote.includes)}#${scopeKey(quote.excludes)}`)).size > 1;
  if (isDifferent) return "differ";
  return noted.length < quotes.length ? "unstated" : "same";
}

/** `today` is the user's calendar day. A quote is good through its last day. */
export function compareQuotes(project: Pick<RenovationProject, "items" | "quotes" | "budget">, today: string): QuoteComparison {
  const quotes = project.quotes.slice(0, PROJECT_LIMITS.quotes);
  const priced = quotes.filter((quote): quote is Quote & { amount: number } => quote.amount !== null);
  const lowest = priced.length === 0 ? null : Math.min(...priced.map((quote) => quote.amount));
  const { estimated } = projectSpending(project);
  const isExpired = (quote: Quote) => quote.validUntil !== null && quote.validUntil < today;
  const difference = (value: number | null, from: number | null) => (value === null || from === null ? null : toCents(value - from));
  return {
    rows: quotes.map((quote) => ({
      quote,
      isExpired: isExpired(quote),
      fromLowest: priced.length < 2 ? null : difference(quote.amount, lowest),
      fromEstimate: difference(quote.amount, estimated),
      fromBudget: difference(quote.amount, project.budget),
    })),
    pricedCount: priced.length,
    scope: compareScope(priced),
    isLowestExpired: lowest !== null && priced.filter((quote) => quote.amount === lowest).every(isExpired),
  };
}
