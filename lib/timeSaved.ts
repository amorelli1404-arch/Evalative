/**
 * lib/timeSaved.ts
 *
 * The savings example on the homepage (components/marketing/independence/TimeBack.tsx):
 * how many hours an agency gets back in a month if each valuation takes less
 * time, and what those hours are worth at a rate the visitor sets. An
 * illustration from assumptions, never a measured result.
 */

export type TimeSavedField = "agents" | "valuations" | "minutes" | "rate";
/** As typed: a number with at most one decimal, and empty while somebody is typing. */
export type TimeSavedEntries = Record<TimeSavedField, string>;

interface FieldLimits {
  start: number;
  max: number;
}

export const TIME_SAVED_LIMITS: Record<TimeSavedField, FieldLimits> = {
  agents: { start: 5, max: 200 },
  valuations: { start: 4, max: 50 },
  minutes: { start: 30, max: 120 },
  rate: { start: 50, max: 500 },
};

export const TIME_SAVED_START: TimeSavedEntries = {
  agents: String(TIME_SAVED_LIMITS.agents.start),
  valuations: String(TIME_SAVED_LIMITS.valuations.start),
  minutes: String(TIME_SAVED_LIMITS.minutes.start),
  rate: String(TIME_SAVED_LIMITS.rate.start),
};

const MINUTES_IN_AN_HOUR = 60;
/** An agency with more agents gets a custom price, so the plan's price is not compared with it. No text names this number. */
const MOST_AGENTS_ON_THE_PLAN = 10;

/** What stands in the field after a key: digits and one decimal, and never more than its most. */
export function cleanEntry(field: TimeSavedField, typed: string): string {
  const number = typed.replace(/[^\d.]/g, "").match(/^\d*(\.\d?)?/)?.[0] ?? "";
  const { max } = TIME_SAVED_LIMITS[field];
  return Number(number) > max ? String(max) : number;
}

/** Whether an agency of this size gets a custom price instead of the plan's. */
export const needsCustomPrice = (entries: TimeSavedEntries): boolean => Number(entries.agents) > MOST_AGENTS_ON_THE_PLAN;

/** Null while a field is empty or 0: no result is better than a made-up one. */
export function timeSaved(entries: TimeSavedEntries): { hours: number; value: number } | null {
  const [agents, valuations, minutes, rate] = [entries.agents, entries.valuations, entries.minutes, entries.rate].map(Number);
  if (![agents, valuations, minutes, rate].every((n) => Number.isFinite(n) && n > 0)) return null;
  const hours = (agents * valuations * minutes) / MINUTES_IN_AN_HOUR;
  return { hours, value: hours * rate };
}
