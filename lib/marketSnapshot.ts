/**
 * lib/marketSnapshot.ts
 *
 * What changed in an area, from the agency's own market records: the medians
 * and the number of sales of the last months, beside those of the equally
 * long period right before.
 *
 * A median is compared only when both periods have enough sales for one. The
 * number of sales is compared only when the files also cover both periods: a
 * file that starts or stops halfway would look like a market that moved.
 */

import { MIN_SAMPLE, areaFigures, areasOf, monthsBefore, salesIn, type AreaFigures, type MarketFigure, type MarketPeriod, type MarketRecord } from "./marketRecords";

/** How far the first and the last sale in the files may lie from the ends of the two periods. */
const MAX_GAP_DAYS = 14;
const MS_PER_DAY = 86_400_000;

export interface MarketChange {
  now: MarketFigure;
  before: MarketFigure;
  /** The difference in the figure's own unit; null when it cannot be compared. */
  difference: number | null;
  /** The same as a percentage of the earlier figure. */
  percent: number | null;
}

export interface MarketSnapshot {
  area: string;
  months: MarketPeriod;
  /** The first and the last day looked at, and the same for the period before. */
  from: string;
  to: string;
  beforeFrom: string;
  beforeTo: string;
  price: MarketChange;
  pricePerSqft: MarketChange;
  days: MarketChange;
  sales: { now: number; before: number; difference: number | null };
  sources: string[];
  /** The day the newest file with a sale in this area came in. */
  importedOn: string | null;
}

const time = (day: string): number => Date.parse(`${day}T00:00:00Z`);
const dayBefore = (day: string): string => new Date(time(day) - MS_PER_DAY).toISOString().slice(0, 10);
const daysBetween = (from: string, to: string): number => (time(to) - time(from)) / MS_PER_DAY;

function changeOf(now: MarketFigure, before: MarketFigure): MarketChange {
  if (now.value === null || before.value === null) return { now, before, difference: null, percent: null };
  const difference = now.value - before.value;
  return { now, before, difference, percent: before.value === 0 ? null : (difference / before.value) * 100 };
}

/** A change smaller than this reads as none. */
const MIN_PERCENT = 0.05;
const direction = (difference: number): string => (difference > 0 ? "Up" : "Down");

/** "Up 3.2% from $408,000". Null when it cannot be compared. */
export function percentChangeText({ percent, before }: MarketChange, format: (value: number) => string): string | null {
  if (percent === null || before.value === null) return null;
  if (Math.abs(percent) < MIN_PERCENT) return `No change from ${format(before.value)}`;
  return `${direction(percent)} ${Math.abs(percent).toFixed(1)}% from ${format(before.value)}`;
}

/** "Down 4 from 30 days". Null when it cannot be compared. */
export function daysChangeText({ difference, before }: MarketChange): string | null {
  if (difference === null || before.value === null) return null;
  const earlier = `${before.value.toLocaleString("en-US")} ${before.value === 1 ? "day" : "days"}`;
  return difference === 0 ? `No change from ${earlier}` : `${direction(difference)} ${Math.abs(difference).toLocaleString("en-US")} from ${earlier}`;
}

export function marketSnapshot(records: readonly MarketRecord[], area: string, months: MarketPeriod, today: string): MarketSnapshot {
  const from = monthsBefore(today, months);
  const beforeTo = dayBefore(from);
  const beforeFrom = monthsBefore(beforeTo, months);
  const now: AreaFigures = areaFigures(records, area, months, today);
  const before: AreaFigures = areaFigures(records, area, months, beforeTo);
  const soldHere = records.filter((record) => record.kind === "sold" && record.area.toLowerCase() === area.toLowerCase());
  const importedOn = soldHere.map((record) => record.importedOn).sort().pop() ?? null;
  // The day a file came in says nothing about where its sales stop, so the last sale decides.
  const isCovered = before.price.from !== null && now.price.to !== null && daysBetween(beforeFrom, before.price.from) <= MAX_GAP_DAYS && daysBetween(now.price.to, today) <= MAX_GAP_DAYS;
  const hasEnough = now.price.count >= MIN_SAMPLE && before.price.count >= MIN_SAMPLE;
  return {
    area, months, from, to: today, beforeFrom, beforeTo,
    price: changeOf(now.price, before.price),
    pricePerSqft: changeOf(now.pricePerSqft, before.pricePerSqft),
    days: changeOf(now.days, before.days),
    sales: { now: now.price.count, before: before.price.count, difference: hasEnough && isCovered ? now.price.count - before.price.count : null },
    sources: Array.from(new Set(salesIn(records, area, months, today).map(({ source }) => source).filter((source) => source !== ""))),
    importedOn,
  };
}

export interface MarketChoice {
  area: string | null;
  months: MarketPeriod | null;
}

/** The area and period to show: what the agent chose, else the area with the most sales, over the shorter period where that has enough of them. */
export function shownMarket(records: readonly MarketRecord[], choice: MarketChoice, today: string): { area: string; months: MarketPeriod } | null {
  const areas = areasOf(records);
  if (areas.length === 0) return null;
  const chosen = areas.find((area) => area === choice.area);
  const busiest = (months: number): { area: string; count: number } =>
    (chosen === undefined ? areas : [chosen]).map((area) => ({ area, count: salesIn(records, area, months, today).length })).reduce((most, next) => (next.count > most.count ? next : most));
  if (choice.months !== null) return { area: busiest(choice.months).area, months: choice.months };
  const half = busiest(6);
  return half.count >= MIN_SAMPLE ? { area: half.area, months: 6 } : { area: busiest(12).area, months: 12 };
}
