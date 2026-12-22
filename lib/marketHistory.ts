/**
 * lib/marketHistory.ts
 *
 * Turns the local market history the valuation report already returns into
 * chart series: the ZIP code's monthly asking price, homes for sale and days
 * on market, and the neighborhood and metro price indexes side by side.
 *
 * Nothing is filled in. A month with no figure is dropped, never read as
 * zero; a series with too few months is reported as such so the view can say
 * "not available" instead of drawing a line through two points. Inputs are
 * never mutated.
 */

/** Fewer points than this is a pair of dots, not a trend. */
export const MIN_HISTORY_POINTS = 3;
/** The level both price indexes are rebased to at the first shared period. */
export const INDEX_BASE = 100;

const PERCENT = 100;
const MONTH_ABBREVIATIONS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})(?:-(\d{2}))?/;
const MONTHS_PER_YEAR = 12;
const MAX_DAY = 31;

export type HistoryMetric = "price" | "listings" | "days";

/** One month of market_conditions.history, as the API returns it. */
export interface MarketHistoryRow {
  month: string;
  median_listing_price: number | null;
  median_days_on_market: number | null;
  active_listing_count: number | null;
}

export interface SeriesPoint {
  /** The date as the API gave it. */
  date: string;
  value: number;
}

export interface MetricSeries {
  /** Oldest first; months with no figure are left out. */
  points: SeriesPoint[];
  /** Change from the first point to the last, in percent. Null with fewer than two points or a zero start. */
  changePercent: number | null;
  hasEnoughPoints: boolean;
  /** Months the API listed without a usable figure for this metric. */
  missingCount: number;
}

interface DateParts {
  year: number;
  month: number;
  day: number;
}

function parseDateParts(date: string): DateParts | null {
  const match = ISO_DATE_PATTERN.exec(date.trim());
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), match[3] === undefined ? 1 : Number(match[3])];
  const isValid = month >= 1 && month <= MONTHS_PER_YEAR && day >= 1 && day <= MAX_DAY;
  return isValid ? { year, month, day } : null;
}

/** A number that orders dates; null for anything that is not a "YYYY-MM" or "YYYY-MM-DD" date. */
function sortKey(date: string): number | null {
  const parts = parseDateParts(date);
  return parts ? (parts.year * MONTHS_PER_YEAR + (parts.month - 1)) * (MAX_DAY + 1) + parts.day : null;
}

/** "Nov 2026" for an axis or table; the text as given when it is not a date. */
export function formatMonthLabel(date: string): string {
  const parts = parseDateParts(date);
  return parts ? `${MONTH_ABBREVIATIONS[parts.month - 1]} ${parts.year}` : date;
}

/** "November 2026" for running text; the text as given when it is not a date. */
export function formatMonthName(date: string): string {
  const parts = parseDateParts(date);
  return parts ? `${MONTH_NAMES[parts.month - 1]} ${parts.year}` : date;
}

/** A month ("2026-11" or "2026-11-01") as the ISO date of its first day, for an as-of line. Null when unreadable. */
export function monthStartDate(month: string | null | undefined): string | null {
  const parts = month ? parseDateParts(month) : null;
  if (!parts) return null;
  return `${parts.year}-${String(parts.month).padStart(2, "0")}-01`;
}

/**
 * Points with a readable date and a usable value, oldest first. When a date
 * appears twice the later entry wins. `allowZero` is for counts, where zero
 * is a real reading; a price or an index of zero is a missing figure.
 */
export function cleanSeries(points: readonly { date: string; value: number | null }[], allowZero: boolean): SeriesPoint[] {
  const byKey = new Map<number, SeriesPoint>();
  points.forEach((point) => {
    const key = sortKey(point.date);
    const value = point.value;
    if (key === null || value === null || !Number.isFinite(value)) return;
    if (value < 0 || (value === 0 && !allowZero)) return;
    byKey.set(key, { date: point.date, value });
  });
  return Array.from(byKey.entries())
    .sort((a, b) => a[0] - b[0])
    .map((entry) => entry[1]);
}

/** Change from the first point to the last, in percent. Null with fewer than two points or a zero start. */
export function periodChangePercent(points: readonly SeriesPoint[]): number | null {
  if (points.length < 2) return null;
  const first = points[0].value;
  if (first === 0) return null;
  return ((points[points.length - 1].value - first) / Math.abs(first)) * PERCENT;
}

export function hasEnoughPoints(points: readonly unknown[], minimum: number = MIN_HISTORY_POINTS): boolean {
  return points.length >= minimum;
}

function metricValue(row: MarketHistoryRow, metric: HistoryMetric): number | null {
  if (metric === "price") return row.median_listing_price;
  if (metric === "listings") return row.active_listing_count;
  return row.median_days_on_market;
}

/** One metric of the ZIP code's monthly history as a chart series. */
export function metricSeries(history: readonly MarketHistoryRow[], metric: HistoryMetric): MetricSeries {
  const raw = history.map((row) => ({ date: row.month, value: metricValue(row, metric) }));
  const points = cleanSeries(raw, metric !== "price");
  return {
    points,
    changePercent: periodChangePercent(points),
    hasEnoughPoints: hasEnoughPoints(points),
    missingCount: history.length - points.length,
  };
}

/** How much of the history a chart shows, in months back from the latest reading. Null is all of it. */
export const HISTORY_RANGES = { "1y": 12, "2y": 24, all: null } as const;
export type HistoryRange = keyof typeof HISTORY_RANGES;

const monthIndex = (date: string): number | null => {
  const parts = parseDateParts(date);
  return parts ? parts.year * MONTHS_PER_YEAR + parts.month - 1 : null;
};

/** The points no older than `months` before the latest one, both ends included. */
export function lastMonths(points: readonly SeriesPoint[], months: number | null): SeriesPoint[] {
  const latest = points.length > 0 ? monthIndex(points[points.length - 1].date) : null;
  if (months === null || latest === null) return [...points];
  return points.filter((point) => (monthIndex(point.date) ?? Number.NEGATIVE_INFINITY) >= latest - months);
}

export interface YearPair {
  date: string;
  value: number;
  yearBefore: number;
}

/** Each of the last twelve months beside the same month a year earlier. A month missing from either year is left out. */
export function compareWithYearBefore(points: readonly SeriesPoint[]): YearPair[] {
  const byMonth = new Map(points.map((point) => [monthIndex(point.date), point.value]));
  return lastMonths(points, MONTHS_PER_YEAR - 1).flatMap((point) => {
    const index = monthIndex(point.date);
    const yearBefore = index === null ? undefined : byMonth.get(index - MONTHS_PER_YEAR);
    return yearBefore === undefined ? [] : [{ date: point.date, value: point.value, yearBefore }];
  });
}

export interface IndexPoint {
  period_end: string;
  index_value: number;
}

export interface IndexLine {
  key: "neighborhood" | "metro";
  /** One value per entry of `dates`, rebased so the first is INDEX_BASE. */
  values: number[];
  /** Change across the dates shown, in percent. */
  changePercent: number | null;
}

export interface IndexComparison {
  /** Oldest first. With two lines, only the periods both indexes report. */
  dates: string[];
  lines: IndexLine[];
  hasEnoughPoints: boolean;
  /** True when both indexes exist but share too few periods, so only one is drawn. */
  isMissingSharedPeriods: boolean;
}

function toSeriesPoints(points: readonly IndexPoint[] | null | undefined): SeriesPoint[] {
  return cleanSeries((points ?? []).map((p) => ({ date: p.period_end, value: p.index_value })), false);
}

function rebasedLine(key: IndexLine["key"], points: readonly SeriesPoint[]): IndexLine {
  const base = points.length > 0 ? points[0].value : 0;
  return {
    key,
    values: points.map((p) => (p.value / base) * INDEX_BASE),
    changePercent: periodChangePercent(points),
  };
}

/**
 * The neighborhood and metro price indexes on one axis. The two are
 * published on different bases and at different intervals, so they are
 * compared only on the periods both report and each is rebased to 100 at
 * the first of those. When they share too few periods (or one is missing),
 * the longer usable index is returned on its own, neighborhood first.
 */
export function compareIndexSeries(neighborhood: readonly IndexPoint[] | null | undefined, metro: readonly IndexPoint[] | null | undefined): IndexComparison {
  const local = toSeriesPoints(neighborhood);
  const wide = toSeriesPoints(metro);
  const wideDates = new Set(wide.map((p) => p.date));
  const localDates = new Set(local.map((p) => p.date));
  const sharedLocal = local.filter((p) => wideDates.has(p.date));
  const sharedWide = wide.filter((p) => localDates.has(p.date));

  if (hasEnoughPoints(sharedLocal) && sharedLocal.length === sharedWide.length) {
    return {
      dates: sharedLocal.map((p) => p.date),
      lines: [rebasedLine("neighborhood", sharedLocal), rebasedLine("metro", sharedWide)],
      hasEnoughPoints: true,
      isMissingSharedPeriods: false,
    };
  }
  const isMissingSharedPeriods = local.length > 0 && wide.length > 0;
  const single: { key: IndexLine["key"]; points: SeriesPoint[] } = hasEnoughPoints(local) || wide.length === 0
    ? { key: "neighborhood", points: local }
    : { key: "metro", points: wide };
  if (single.points.length === 0) return { dates: [], lines: [], hasEnoughPoints: false, isMissingSharedPeriods };
  return {
    dates: single.points.map((p) => p.date),
    lines: [rebasedLine(single.key, single.points)],
    hasEnoughPoints: hasEnoughPoints(single.points),
    isMissingSharedPeriods,
  };
}
