/**
 * lib/lookups.ts
 *
 * Figures looked up at the property data supplier: how their date is worded,
 * and which lookups failed, so a figure that could not be read is never
 * taken for one that does not exist. RentCast sends no date with its
 * figures, so the date beside them is the day they were looked up.
 */

import { endSentence } from "./sentence";
import { DATE_NOT_REPORTED, formatAsOf } from "./sourceMeta";

const LOOKUP_DATE_NOTE = "The date is the day we looked this up";

/** "looked up Jun 12, 2026", for a line of text; says so when the day is not known. */
export function lookedUpOn(asOf: string | null | undefined): string {
  const date = formatAsOf(asOf);
  return date === null ? DATE_NOT_REPORTED : `looked up ${date}`;
}

/** What a source line says after the date: the limitation, then what the date means when there is one. */
export function lookupNote(limitation: string | null, asOf: string | null | undefined): string | null {
  const parts = [limitation, formatAsOf(asOf) === null ? null : LOOKUP_DATE_NOTE].filter((part): part is string => Boolean(part));
  return parts.length === 0 ? null : parts.map(endSentence).join(" ");
}

/** The earliest of the known dates; null when none is known. */
export function oldestDate(dates: readonly (string | null | undefined)[]): string | null {
  const known = dates.filter((date): date is string => formatAsOf(date) !== null);
  return known.length === 0 ? null : known.reduce((oldest, date) => (Date.parse(date) < Date.parse(oldest) ? date : oldest));
}

export interface LoadedById<T> {
  found: Readonly<Record<string, T>>;
  /** The ones whose request failed: not the same as having no figure. */
  failed: readonly string[];
}

/** Loads each on its own: one that fails does not take the others with it, and is named. */
export async function loadById<T>(ids: readonly string[], load: (id: string) => Promise<T>): Promise<LoadedById<T>> {
  const answers = await Promise.allSettled(ids.map(load));
  return {
    found: Object.fromEntries(answers.flatMap((answer, index) => (answer.status === "fulfilled" ? [[ids[index], answer.value] as const] : []))),
    failed: ids.filter((_, index) => answers[index].status === "rejected"),
  };
}
