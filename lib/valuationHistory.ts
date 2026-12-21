/**
 * lib/valuationHistory.ts
 *
 * "How does this valuation compare with the last one?" The API returns only
 * the current automated valuation, so earlier ones are remembered in this
 * browser: each time a connected property syncs with a new valuation date,
 * the figure is appended to a small per-property history.
 *
 * Only real valuations of connected properties belong in the history.
 * recordValuation refuses an entry without a property id, so demo figures
 * cannot be stored as if they were real; a demo "previous valuation" is
 * passed straight to compareValuations and never recorded.
 */

import { cleanSeries, type SeriesPoint } from "./marketHistory";

export interface ValuationRecord {
  propertyId: string;
  value: number;
  /** ISO date or date-time the valuation is as of. */
  asOf: string;
}

export type ValuationHistory = readonly ValuationRecord[];

export const VALUATION_HISTORY_STORAGE_KEY = "evalative.dashboard.valuationHistory.v1";
/** Oldest entries beyond this are dropped, per property, so storage cannot grow without limit. */
export const MAX_VALUATIONS_PER_PROPERTY = 24;

function timeOf(asOf: string): number | null {
  const time = Date.parse(asOf);
  return Number.isNaN(time) ? null : time;
}

function isValidRecord(record: ValuationRecord): boolean {
  return (
    typeof record.propertyId === "string" &&
    record.propertyId.length > 0 &&
    typeof record.value === "number" &&
    Number.isFinite(record.value) &&
    record.value > 0 &&
    typeof record.asOf === "string" &&
    timeOf(record.asOf) !== null
  );
}

/** A property's entries, oldest first. */
function entriesFor(history: ValuationHistory, propertyId: string): ValuationRecord[] {
  return history
    .filter((record) => record.propertyId === propertyId)
    .sort((a, b) => (timeOf(a.asOf) as number) - (timeOf(b.asOf) as number));
}

/**
 * The history with `record` added. Returns the same history, unchanged, when
 * the record is invalid (no property id, no positive value, unreadable date)
 * or the property already has an entry for that date -- a re-sync of the
 * same valuation is not a new valuation.
 */
export function recordValuation(history: ValuationHistory, record: ValuationRecord): ValuationHistory {
  if (!isValidRecord(record)) return history;
  const time = timeOf(record.asOf);
  const existing = entriesFor(history, record.propertyId);
  if (existing.some((entry) => timeOf(entry.asOf) === time)) return history;

  const entry: ValuationRecord = { propertyId: record.propertyId, value: record.value, asOf: record.asOf };
  const kept = entriesFor([...existing, entry], record.propertyId).slice(-MAX_VALUATIONS_PER_PROPERTY);
  return [...history.filter((other) => other.propertyId !== record.propertyId), ...kept];
}

/**
 * The most recent valuation of this property dated before `currentAsOf`.
 * Null when there is none (the first sync), or when the current valuation
 * has no readable date to compare against.
 */
export function previousValuation(history: ValuationHistory, propertyId: string | null, currentAsOf: string | null): ValuationRecord | null {
  if (!propertyId || currentAsOf === null) return null;
  const currentTime = timeOf(currentAsOf);
  if (currentTime === null) return null;
  const earlier = entriesFor(history, propertyId).filter((record) => (timeOf(record.asOf) as number) < currentTime);
  return earlier.length > 0 ? earlier[earlier.length - 1] : null;
}

/**
 * One property's valuations for a chart, oldest first. The same valuation can
 * be recorded under two dates (when it was made and when it was synced), so a
 * value equal to the one before it is not a new point.
 */
export function valuationSeries(history: ValuationHistory, propertyId: string | null): SeriesPoint[] {
  if (!propertyId) return [];
  const mine = history.filter((record) => record.propertyId === propertyId).map((record) => ({ date: record.asOf, value: record.value }));
  return cleanSeries(mine, false).filter((point, index, all) => index === 0 || point.value !== all[index - 1].value);
}

export interface ValuationPoint {
  value: number | null;
  asOf: string | null;
}

export interface ValuationComparison {
  currentValue: number;
  previousValue: number;
  previousAsOf: string | null;
  /** current - previous. */
  changeAmount: number;
  changePercent: number;
  direction: "up" | "down" | "unchanged";
}

/** Previous against current. Null when either figure is missing or not a positive number -- there is nothing to compare. */
export function compareValuations(current: ValuationPoint | null, previous: ValuationPoint | null): ValuationComparison | null {
  const currentValue = current?.value ?? null;
  const previousValue = previous?.value ?? null;
  if (currentValue === null || previousValue === null) return null;
  if (!Number.isFinite(currentValue) || !Number.isFinite(previousValue) || currentValue <= 0 || previousValue <= 0) return null;

  const changeAmount = currentValue - previousValue;
  return {
    currentValue,
    previousValue,
    previousAsOf: previous?.asOf ?? null,
    changeAmount,
    changePercent: (changeAmount / previousValue) * 100,
    direction: changeAmount > 0 ? "up" : changeAmount < 0 ? "down" : "unchanged",
  };
}

// ---------------------------------------------------------------------------
// Storage
//
// Stored data is external data: anything that is not a well-formed record is
// dropped on the way in. Storage that is blocked or full is not an error the
// user can act on, so both functions report failure instead of throwing.
// ---------------------------------------------------------------------------

/** Well-formed records out of whatever was stored; an empty history for anything else. */
export function parseValuationHistory(raw: unknown): ValuationHistory {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((entry): entry is ValuationRecord => typeof entry === "object" && entry !== null && isValidRecord(entry as ValuationRecord))
    .map((entry) => ({ propertyId: entry.propertyId, value: entry.value, asOf: entry.asOf }));
}

export function readValuationHistory(storage: Pick<Storage, "getItem">): ValuationHistory {
  try {
    const raw = storage.getItem(VALUATION_HISTORY_STORAGE_KEY);
    return raw === null ? [] : parseValuationHistory(JSON.parse(raw));
  } catch {
    // Blocked storage or corrupt JSON: start again with no history.
    return [];
  }
}

/** True when the history was saved. */
export function writeValuationHistory(storage: Pick<Storage, "setItem">, history: ValuationHistory): boolean {
  try {
    storage.setItem(VALUATION_HISTORY_STORAGE_KEY, JSON.stringify(history));
    return true;
  } catch {
    // Storage blocked or full: the comparison is simply unavailable next time.
    return false;
  }
}
