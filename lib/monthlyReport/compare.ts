/**
 * lib/monthlyReport/compare.ts
 *
 * What differs between two monthly reports. An edited price is somebody's
 * change, never the market's, and an estimate is never compared with an
 * entered price.
 */

import { formatSignedPercent } from "../chartScale";
import { formatMetricValue } from "../scenarioCompare";
import { compareValuations } from "../valuationHistory";
import type { HomeSnapshot, MonthlyReport } from "./types";

export type ChangeKind = "value" | "rent" | "equity" | "cashFlow";

export interface HomeChange {
  homeId: string;
  homeTitle: string;
  kind: ChangeKind;
  text: string;
}

export interface MonthComparison {
  changes: HomeChange[];
  /** Why a figure was left uncompared, in a sentence each. */
  notCompared: string[];
  addedHomes: string[];
  removedHomes: string[];
  /** Same properties, and no change in value, rent, equity or cash flow. */
  isUnchanged: boolean;
}

export const dollars = (value: number): string => formatMetricValue("currency", Math.round(value));
export const dollarsPerMonth = (value: number): string => `${dollars(value)} a month`;

/** Figures are printed in whole dollars, so a smaller difference would read as none. */
const isSame = (a: number, b: number): boolean => Math.round(a) === Math.round(b);

interface FigureWords {
  /** Both present and different. */
  changed: (from: number, to: number) => string;
  appeared: (to: number) => string;
  gone: (from: number) => string;
}

function describeFigure(before: number | null, after: number | null, words: FigureWords): string | null {
  if (before === null) return after === null ? null : words.appeared(after);
  if (after === null) return words.gone(before);
  return isSame(before, after) ? null : words.changed(before, after);
}

const moved = (from: number, to: number): string => (to > from ? "up" : "down");

/** "up $5,000 (+1.3%), from $391,000 to $396,000". */
function estimateMove(from: number, to: number, format: (value: number) => string): string {
  const comparison = compareValuations({ value: to, asOf: null }, { value: from, asOf: null });
  const percent = comparison ? ` (${formatSignedPercent(comparison.changePercent)})` : "";
  return `${moved(from, to)} ${dollars(Math.abs(to - from))}${percent}, from ${format(from)} to ${format(to)}`;
}

function valueWords(isOwn: boolean): FigureWords {
  return isOwn
    ? {
        changed: (from, to) => `The entered price was changed from ${dollars(from)} to ${dollars(to)}.`,
        appeared: (to) => `A price was entered: ${dollars(to)}.`,
        gone: () => "There is no entered price any more.",
      }
    : {
        changed: (from, to) => `The estimated value is ${estimateMove(from, to, dollars)}.`,
        appeared: (to) => `An estimated value is now available: ${dollars(to)}.`,
        gone: (from) => `No estimated value is available. The earlier one was ${dollars(from)}.`,
      };
}

function rentWords(isOwn: boolean): FigureWords {
  return isOwn
    ? {
        changed: (from, to) => `The entered rent was changed from ${dollars(from)} to ${dollarsPerMonth(to)}.`,
        appeared: (to) => `A rent was entered: ${dollarsPerMonth(to)}.`,
        gone: () => "There is no entered rent any more.",
      }
    : {
        changed: (from, to) => `The rent estimate is ${estimateMove(from, to, dollarsPerMonth)}.`,
        appeared: (to) => `A rent estimate is now available: ${dollarsPerMonth(to)}.`,
        gone: () => "No rent estimate is available any more.",
      };
}

function resultWords(name: string, isOwn: boolean, format: (value: number) => string): FigureWords {
  const label = isOwn ? `${name} on the entered figures` : `Estimated ${name.toLowerCase()}`;
  return {
    changed: (from, to) => `${label} went from ${format(from)} to ${format(to)}.`,
    appeared: (to) => `${label} can now be worked out: ${format(to)}.`,
    gone: () => `${label} can no longer be worked out.`,
  };
}

/** True when both months hold a value of a different kind. */
const hasMixedBasis = (before: HomeSnapshot, after: HomeSnapshot): boolean => before.value !== null && after.value !== null && before.value.basis !== after.value.basis;

function homeChanges(before: HomeSnapshot, after: HomeSnapshot): HomeChange[] {
  const isOwn = after.status === "own";
  const isMixed = hasMixedBasis(before, after);
  const lines: [ChangeKind, string | null][] = [
    ["value", isMixed ? null : describeFigure(before.value?.amount ?? null, after.value?.amount ?? null, valueWords(isOwn))],
    ["rent", describeFigure(before.monthlyRent, after.monthlyRent, rentWords(isOwn))],
    // Equity follows the value, so it has the same basis problem.
    ["equity", isMixed ? null : describeFigure(before.equity, after.equity, resultWords("Equity", isOwn, dollars))],
    ["cashFlow", describeFigure(before.monthlyCashFlow, after.monthlyCashFlow, resultWords("Cash flow", isOwn, dollarsPerMonth))],
  ];
  return lines.flatMap(([kind, text]) => (text === null ? [] : [{ homeId: after.id, homeTitle: after.title, kind, text }]));
}

export function compareMonthlyReports(previous: MonthlyReport, current: MonthlyReport): MonthComparison {
  const pairs = current.homes.flatMap((after) => {
    const before = previous.homes.find((home) => home.id === after.id);
    return before ? [{ before, after }] : [];
  });
  const changes = pairs.flatMap(({ before, after }) => homeChanges(before, after));
  const notCompared = pairs
    .filter(({ before, after }) => hasMixedBasis(before, after))
    .map(({ after }) => `${after.title}: one update holds an estimate and the other an entered price, so the two are not compared.`);
  const titlesOnlyIn = (report: MonthlyReport, other: MonthlyReport) => report.homes.filter((home) => !other.homes.some((entry) => entry.id === home.id)).map((home) => home.title);
  const addedHomes = titlesOnlyIn(current, previous);
  const removedHomes = titlesOnlyIn(previous, current);
  return { changes, notCompared, addedHomes, removedHomes, isUnchanged: [changes, notCompared, addedHomes, removedHomes].every((list) => list.length === 0) };
}
