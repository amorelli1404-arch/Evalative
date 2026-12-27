/**
 * lib/monitoring.ts
 *
 * What the "What has changed" view knows about each property over time, from
 * three dated sources: automated valuations this browser has seen (synced
 * properties), prices the agent saved (properties kept in this browser) and
 * the intelligence feed. A price somebody entered is never called a valuation, and the model's
 * starting figures are never recorded as if they had been entered.
 *
 * Nothing runs in the background. An entry exists because a figure was synced
 * or saved, so "nothing changed" only ever means nothing recorded here did.
 */

import type { TabKey } from "../components/dashboard/PremiumDashboard";
import { formatSignedPercent } from "./chartScale";
import type { FeedItem, FeedKind } from "./intelligenceFeed";
import { isLocalId, type LocalProperty, type LocalStore } from "./localPortfolio";
import { enteredValueLogKey, monitorSettingsKey } from "./personalSlots";
import { isFigureEntered, readConfirmedFigures } from "./enteredFigures";
import type { PropertyRecord, RecordStatus } from "./propertyRecords";
import { formatMetricValue } from "./scenarioCompare";
import { formatAsOf } from "./sourceMeta";
import { compareValuations, valuationSeries, type ValuationComparison, type ValuationHistory } from "./valuationHistory";

const DAY_MS = 86_400_000;
const money = (value: number): string => formatMetricValue("currency", value);
/** Null for anything that is not a readable date. */
const timeOf = (iso: string | null): number | null => {
  const time = iso === null ? Number.NaN : Date.parse(iso);
  return Number.isNaN(time) ? null : time;
};

// ---------------------------------------------------------------------------
// Prices the agent entered
// ---------------------------------------------------------------------------

export interface EnteredPrice {
  value: number;
  /** When the price was saved. */
  at: string;
}

/** Oldest entries beyond this are dropped, per property. */
export const MAX_ENTERED_PRICES = 24;

/** What the two readers below need of a property; a PropertyRecord has it all. */
type EnteredHome = Partial<Pick<PropertyRecord, "value" | "monthlyRent" | "confirmed">>;

/** The price of a browser-kept property. The model's starting price counts as not entered. */
export function enteredPriceOf({ value = null, confirmed }: EnteredHome): number | null {
  return value !== null && Number.isFinite(value) && value > 0 && isFigureEntered("homeValue", value, confirmed) ? value : null;
}

/** The rent of a browser-kept property, by the same rule. */
export function enteredRentOf({ monthlyRent = null, confirmed }: EnteredHome): number | null {
  return isFigureEntered("monthlyRent", monthlyRent, confirmed) ? monthlyRent : null;
}

function parseEnteredPrice(raw: unknown): EnteredPrice | null {
  if (typeof raw !== "object" || raw === null) return null;
  const { value, at } = raw as Record<string, unknown>;
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return null;
  return typeof at === "string" && timeOf(at) !== null ? { value, at } : null;
}

/** Oldest first. Damaged entries are dropped; a synced property or the sample has none. */
export function readEnteredPrices(store: Pick<LocalStore, "getItem">, propertyId: string): EnteredPrice[] {
  if (!isLocalId(propertyId)) return [];
  try {
    const stored: unknown = JSON.parse(store.getItem(enteredValueLogKey(propertyId)) ?? "null");
    if (!Array.isArray(stored)) return [];
    return stored
      .map(parseEnteredPrice)
      .filter((entry): entry is EnteredPrice => entry !== null)
      .sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
      .slice(-MAX_ENTERED_PRICES);
  } catch {
    return [];
  }
}

/** The log with a new price at the end; the same log when there is no price or it is the last one again. */
export function appendEnteredPrice(log: readonly EnteredPrice[], price: number | null, savedAt: string, now: Date): readonly EnteredPrice[] {
  const last = log[log.length - 1];
  if (price === null || last?.value === price) return log;
  const saved = timeOf(savedAt);
  // A damaged save time reads as 1970 (lib/localPortfolio.ts), and a clock can be set back.
  const at = saved !== null && saved > 0 && saved <= now.getTime() ? saved : now.getTime();
  const inOrder = Math.max(at, last ? Date.parse(last.at) : at);
  return [...log, { value: price, at: new Date(inOrder).toISOString() }].slice(-MAX_ENTERED_PRICES);
}

/** Logs the saved price of each browser-kept property that has a new one. True when anything was written. */
export function recordEnteredPrices(store: LocalStore, homes: readonly LocalProperty[], now: Date): boolean {
  const written = homes.map((home) => {
    if (!isLocalId(home.id)) return false;
    const log = readEnteredPrices(store, home.id);
    const price = enteredPriceOf({ value: home.assumptions.homeValue, confirmed: readConfirmedFigures(store, home.id) });
    const next = appendEnteredPrice(log, price, home.savedAt, now);
    if (next === log) return false;
    try {
      store.setItem(enteredValueLogKey(home.id), JSON.stringify(next));
      return true;
    } catch {
      return false;
    }
  });
  return written.some(Boolean);
}

// ---------------------------------------------------------------------------
// What to show for a property
// ---------------------------------------------------------------------------

export const WATCHES = {
  value: { label: "Value", description: "The current value, how it moved and its history." },
  rent: { label: "Rent", description: "The monthly rent and changes to it." },
  market: { label: "Asking prices and mortgage rate", description: "The typical asking price in the ZIP code and the 30-year rate." },
  comparables: { label: "Comparables", description: "How many comparable listings came with the last update." },
  assumptions: { label: "Saved figures and work", description: "Saved figures, scenarios, renovation plans and reports." },
} as const;
export type WatchKey = keyof typeof WATCHES;
export const WATCH_KEYS = Object.keys(WATCHES) as WatchKey[];

/** Market data and comparable listings only ever arrive with a synced property. */
export function watchesFor(status: RecordStatus): WatchKey[] {
  return status === "own" ? ["value", "rent", "assumptions"] : WATCH_KEYS;
}

/** The kinds the user turned off. Everything else is shown. */
export function readHiddenWatches(store: Pick<LocalStore, "getItem">, propertyId: string): WatchKey[] {
  if (propertyId === "") return [];
  try {
    const stored: unknown = JSON.parse(store.getItem(monitorSettingsKey(propertyId)) ?? "null");
    const hidden = typeof stored === "object" && stored !== null ? (stored as { hidden?: unknown }).hidden : null;
    return Array.isArray(hidden) ? WATCH_KEYS.filter((key) => hidden.includes(key)) : [];
  } catch {
    return [];
  }
}

export function toggleWatch(hidden: readonly WatchKey[], key: WatchKey): WatchKey[] {
  return hidden.includes(key) ? hidden.filter((entry) => entry !== key) : [...hidden, key];
}

/** False when the browser refused, or when there is no property to keep it for. */
export function writeHiddenWatches(store: Pick<LocalStore, "setItem">, propertyId: string, hidden: readonly WatchKey[]): boolean {
  if (propertyId === "") return false;
  try {
    store.setItem(monitorSettingsKey(propertyId), JSON.stringify({ hidden }));
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Value over time
// ---------------------------------------------------------------------------

export type ValueBasis = "valuation" | "entered";

export const BASIS_LABEL: Record<ValueBasis, string> = { valuation: "Computer estimate", entered: "Entered price" };

export interface ValuePoint {
  value: number;
  at: string;
  basis: ValueBasis;
}

/** One property's dated values, oldest first, each marked with what it is. */
export function valueHistory(propertyId: string, valuations: ValuationHistory, entered: readonly EnteredPrice[]): ValuePoint[] {
  if (isLocalId(propertyId)) return entered.map(({ value, at }) => ({ value, at, basis: "entered" as const }));
  return valuationSeries(valuations, propertyId).map(({ value, date }) => ({ value, at: date, basis: "valuation" as const }));
}

export interface HomeValue {
  basis: ValueBasis;
  /** Null when there is no valuation, or no price has been entered. */
  value: number | null;
  asOf: string | null;
  /** Against the value before it; null when there is none. */
  comparison: ValuationComparison | null;
}

export function homeValue(record: PropertyRecord, points: readonly ValuePoint[]): HomeValue {
  if (record.status !== "own") {
    const { value, movement } = record;
    const previous = value !== null && movement ? { value: value - movement.changeAmount, asOf: movement.since } : null;
    return { basis: "valuation", value, asOf: record.valuedAt, comparison: compareValuations({ value, asOf: record.valuedAt }, previous) };
  }
  const value = enteredPriceOf(record);
  const last = points[points.length - 1];
  const isLogged = last !== undefined && last.value === value;
  const previous = isLogged ? points[points.length - 2] : last;
  const asOf = isLogged ? last.at : null;
  return { basis: "entered", value, asOf, comparison: compareValuations({ value, asOf }, previous ? { value: previous.value, asOf: previous.at } : null) };
}

// ---------------------------------------------------------------------------
// How old a figure is
// ---------------------------------------------------------------------------

export type Freshness = "fresh" | "aging" | "old" | "never";
export const FRESHNESS_LABEL: Record<Freshness, string> = { fresh: "Fresh", aging: "Getting old", old: "Old", never: "No date" };

export type FreshnessSource = "valuation" | "entered" | "rent" | "market" | "mortgage" | "comparables";

/**
 * Up to `freshDays` a figure is fresh, up to `agingDays` getting old, then old.
 * - valuation, rent, comparables: a month, then the 90 days after which the
 *   Valuation view already advises care.
 * - entered: a price the user set; worth another look after a season.
 * - market: published monthly and dated the first of the month, several weeks late.
 * - mortgage: published weekly.
 */
export const FRESHNESS_DAYS: Record<FreshnessSource, { freshDays: number; agingDays: number }> = {
  valuation: { freshDays: 30, agingDays: 90 },
  rent: { freshDays: 30, agingDays: 90 },
  comparables: { freshDays: 30, agingDays: 90 },
  entered: { freshDays: 90, agingDays: 180 },
  market: { freshDays: 75, agingDays: 135 },
  mortgage: { freshDays: 14, agingDays: 45 },
};

/** Whole days since a date. Null when it is missing, unreadable or in the future; a day's slack covers time zones. */
export function ageInDays(asOf: string | null, now: Date): number | null {
  const time = timeOf(asOf);
  if (time === null || time - now.getTime() > DAY_MS) return null;
  return Math.max(0, Math.floor((now.getTime() - time) / DAY_MS));
}

export function freshnessOf(source: FreshnessSource, asOf: string | null, now: Date): Freshness {
  const age = ageInDays(asOf, now);
  if (age === null) return "never";
  const { freshDays, agingDays } = FRESHNESS_DAYS[source];
  return age <= freshDays ? "fresh" : age <= agingDays ? "aging" : "old";
}

// ---------------------------------------------------------------------------
// What happened
// ---------------------------------------------------------------------------

type FeedSource = Pick<FeedItem, "id" | "kind" | "propertyId" | "title" | "detail" | "source" | "asOf" | "view" | "actionLabel"> & { whyItMatters?: string | null };

export interface MonitorEvent extends Omit<FeedSource, "kind" | "propertyId"> {
  watch: WatchKey;
  /** The day is not known, only the month. */
  isMonthly: boolean;
  /** False for the earliest figure kept, which has nothing to compare with. */
  isChange: boolean;
}

const WATCH_OF_FEED: Record<FeedKind, WatchKey> = { value: "value", rent: "rent", market: "market", scenario: "assumptions", renovation: "assumptions", report: "assumptions" };

const EVENT_COPY: Record<ValueBasis, { earliest: string; source: string; view: TabKey; actionLabel: string }> = {
  valuation: { earliest: "The earliest valuation this browser remembers for this property.", source: "Computer estimate, as seen in this browser", view: "valuation", actionLabel: "See the valuation" },
  entered: { earliest: "The earliest price kept here for this property.", source: "Figures saved in this browser", view: "properties", actionLabel: "Go to all properties" },
};

/** One event per value: the earliest as a record, each later one as a change. */
export function valueEvents(points: readonly ValuePoint[]): MonitorEvent[] {
  return points.flatMap((point, index): MonitorEvent[] => {
    const { earliest, source, view, actionLabel } = EVENT_COPY[point.basis];
    const base = { id: `history:${index}:${point.at}`, watch: "value" as const, source, asOf: point.at, view, actionLabel, isMonthly: false };
    const previous = points[index - 1];
    const change = previous ? compareValuations({ value: point.value, asOf: point.at }, { value: previous.value, asOf: previous.at }) : null;
    if (change === null) return [{ ...base, title: `${BASIS_LABEL[point.basis]}: ${money(point.value)}`, detail: earliest, isChange: false }];
    // Figures are shown in whole dollars, so a smaller change would read as none.
    if (Math.round(change.changeAmount) === 0) return [];
    return [{
      ...base,
      title: `${BASIS_LABEL[point.basis]} ${change.changeAmount > 0 ? "up" : "down"} ${money(Math.abs(change.changeAmount))}`,
      detail: `Now ${money(change.currentValue)}, against ${money(change.previousValue)} on ${formatAsOf(change.previousAsOf)} (${formatSignedPercent(change.changePercent)}).`,
      isChange: true,
    }];
  });
}

/** A property's history and feed items as one list, newest first with undated items last, without what the user turned off. */
export function homeEvents(propertyId: string, points: readonly ValuePoint[], feed: readonly FeedSource[], hidden: readonly WatchKey[]): MonitorEvent[] {
  // The history already lists every change, the one in the feed included.
  const hasChanges = points.length > 1;
  const fromFeed = feed
    .filter((item) => item.propertyId === propertyId && !(hasChanges && item.kind === "value"))
    .map(({ id, kind, title, detail, source, asOf, view, actionLabel, whyItMatters }): MonitorEvent => ({
      id, title, detail, source, asOf, view, actionLabel, whyItMatters, watch: WATCH_OF_FEED[kind], isMonthly: kind === "market", isChange: true,
    }));
  const rank = (event: MonitorEvent): number => timeOf(event.asOf) ?? 0;
  return [...valueEvents(points), ...fromFeed].filter((event) => !hidden.includes(event.watch)).sort((a, b) => rank(b) - rank(a));
}

// ---------------------------------------------------------------------------
// This week, this month
// ---------------------------------------------------------------------------

export const PERIODS = { week: { label: "This week", days: 7 }, month: { label: "This month", days: 30 } } as const;
export type Period = keyof typeof PERIODS;

export interface MonitoredHome {
  id: string;
  title: string;
  /** The client it is filed under. */
  client?: string | null;
  /** Empty when the value is turned off for this property. */
  points: readonly ValuePoint[];
  events: readonly MonitorEvent[];
}

export interface PeriodSummary {
  period: Period;
  /** Properties with something dated inside the period. */
  homes: { id: string; title: string; client: string | null; basis: ValueBasis | null; netChange: ValuationComparison | null; events: MonitorEvent[] }[];
  changeCount: number;
}

/** From the last value before the period (or the first one inside it) to the latest. Null when that is no change. */
function netChange(points: readonly ValuePoint[], start: number, end: number): ValuationComparison | null {
  const known = points.filter((point) => Date.parse(point.at) <= end);
  const inside = known.filter((point) => Date.parse(point.at) > start);
  const before = known.filter((point) => Date.parse(point.at) <= start);
  const baseline = before[before.length - 1] ?? inside[0];
  const latest = inside[inside.length - 1];
  if (!baseline || !latest) return null;
  const change = compareValuations({ value: latest.value, asOf: latest.at }, { value: baseline.value, asOf: baseline.at });
  return change && Math.round(change.changeAmount) !== 0 ? change : null;
}

/** What is dated inside the last 7 or 30 days. Undated items are left out rather than placed by guess. */
export function summarisePeriod(homes: readonly MonitoredHome[], period: Period, now: Date): PeriodSummary {
  const end = now.getTime();
  const start = end - PERIODS[period].days * DAY_MS;
  const active = homes
    .map((home) => ({
      id: home.id,
      title: home.title,
      client: home.client ?? null,
      basis: home.points[0]?.basis ?? null,
      netChange: netChange(home.points, start, end),
      events: home.events.filter((event) => {
        const time = timeOf(event.asOf);
        return time !== null && time > start && time <= end;
      }),
    }))
    .filter((home) => home.events.length > 0);
  return { period, homes: active, changeCount: active.reduce((sum, home) => sum + home.events.filter((event) => event.isChange).length, 0) };
}

export function summaryHeadline({ period, homes, changeCount }: PeriodSummary): string {
  const when = `in the last ${PERIODS[period].days} days`;
  if (homes.length === 0) return `Nothing recorded in this browser changed ${when}.`;
  if (changeCount === 0) return `Nothing changed ${when}. A first figure was recorded for ${homes.length === 1 ? "one property" : `${homes.length} properties`}.`;
  const changed = homes.filter((home) => home.events.some((event) => event.isChange)).length;
  return `${changeCount} ${changeCount === 1 ? "update" : "updates"} across ${changed} ${changed === 1 ? "property" : "properties"} ${when}.`;
}
