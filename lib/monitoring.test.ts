import { describe, expect, it } from "vitest";
import type { LocalProperty } from "./localPortfolio";
import {
  FRESHNESS_DAYS, MAX_ENTERED_PRICES, WATCH_KEYS, ageInDays, appendEnteredPrice, enteredPriceOf, enteredRentOf, freshnessOf, homeEvents, homeValue,
  readEnteredPrices, readHiddenWatches, recordEnteredPrices, summarisePeriod, summaryHeadline, toggleWatch, valueEvents, valueHistory, watchesFor, writeHiddenWatches,
  type MonitoredHome, type ValuePoint,
} from "./monitoring";
import { enteredValueLogKey, monitorSettingsKey } from "./personalSlots";
import { DEFAULT_ASSUMPTIONS } from "./premiumTypes";
import type { PropertyRecord } from "./propertyRecords";

const NOW = new Date("2026-12-22T12:00:00.000Z");
const HOME = "local-a";

function memoryStore(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  const writes: string[] = [];
  return {
    writes,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { writes.push(key); data.set(key, value); },
  };
}
const blockedStore = {
  getItem: (): string | null => { throw new Error("blocked"); },
  setItem: (): void => { throw new Error("blocked"); },
};

function own(homeValue: number, savedAt: string, monthlyRent = 2000, id = HOME): LocalProperty {
  return { id, name: "12 Oak St", location: "", assumptions: { ...DEFAULT_ASSUMPTIONS, homeValue, monthlyRent }, savedAt };
}
const record = (over: Partial<PropertyRecord>): PropertyRecord => ({
  id: HOME, title: "12 Oak St", locality: "", status: "own", statusLabel: "Your figures", value: 450000, monthlyCashFlow: null, isActive: false, client: null,
  propertyType: null, bedrooms: null, bathrooms: null, livingAreaSqft: null, equity: null, monthlyRent: 2000, grossYieldPercent: null, valuedAt: null,
  movement: null, purchasePrice: null, ...over,
});
const point = (value: number, at: string, basis: ValuePoint["basis"] = "entered"): ValuePoint => ({ value, at, basis });
const feedItem = (over: object = {}) => ({
  id: "scenario:1", kind: "scenario" as const, propertyId: HOME, title: "Scenario saved: Sell", detail: "", source: "", asOf: "2026-12-20T00:00:00Z" as string | null, view: "simulator" as const, actionLabel: "Open", ...over,
});

describe("prices the user entered", () => {
  it("does not count untouched starting figures as entered", () => {
    const { homeValue: price, monthlyRent } = DEFAULT_ASSUMPTIONS;
    expect(enteredPriceOf({ value: price, monthlyRent })).toBeNull();
    // A rent that was entered says nothing about the price.
    expect(enteredPriceOf({ value: price, monthlyRent: 1900 })).toBeNull();
    expect(enteredPriceOf({ value: price, monthlyRent, confirmed: ["homeValue"] })).toBe(price);
    expect(enteredPriceOf({ value: 0, monthlyRent: 1900 })).toBeNull();
    expect(enteredPriceOf({ value: null, monthlyRent: null })).toBeNull();
    expect(enteredRentOf({ monthlyRent })).toBeNull();
    expect(enteredRentOf({ monthlyRent: 1900 })).toBe(1900);
  });

  it("logs a changed price once, dated when it was saved", () => {
    const store = memoryStore();
    expect(recordEnteredPrices(store, [own(DEFAULT_ASSUMPTIONS.homeValue, "2026-12-01T00:00:00.000Z", DEFAULT_ASSUMPTIONS.monthlyRent)], NOW)).toBe(false);
    expect(recordEnteredPrices(store, [own(400000, "2026-12-02T00:00:00.000Z")], NOW)).toBe(true);
    expect(recordEnteredPrices(store, [own(400000, "2026-12-03T00:00:00.000Z", 2100)], NOW)).toBe(false);
    expect(recordEnteredPrices(store, [own(410000, "2026-12-04T00:00:00.000Z")], NOW)).toBe(true);
    expect(readEnteredPrices(store, HOME)).toEqual([{ value: 400000, at: "2026-12-02T00:00:00.000Z" }, { value: 410000, at: "2026-12-04T00:00:00.000Z" }]);
    expect(store.writes).toHaveLength(2);
  });

  it("never logs a loaded home or the sample", () => {
    const store = memoryStore();
    expect(recordEnteredPrices(store, [own(400000, NOW.toISOString(), 2000, "3f2c"), own(400000, NOW.toISOString(), 2000, "")], NOW)).toBe(false);
    expect(store.writes).toEqual([]);
  });

  it("uses today for an unusable save time and keeps entries in order", () => {
    expect(appendEnteredPrice([], 1, new Date(0).toISOString(), NOW)[0].at).toBe(NOW.toISOString());
    expect(appendEnteredPrice([], 1, "nonsense", NOW)[0].at).toBe(NOW.toISOString());
    expect(appendEnteredPrice([], 1, "2030-01-01T00:00:00Z", NOW)[0].at).toBe(NOW.toISOString());
    const log = [{ value: 1, at: "2026-12-10T00:00:00.000Z" }];
    expect(appendEnteredPrice(log, 2, "2026-12-01T00:00:00Z", NOW)[1].at).toBe("2026-12-10T00:00:00.000Z");
    expect(log).toHaveLength(1);
  });

  it("drops the oldest beyond the cap", () => {
    const full = Array.from({ length: MAX_ENTERED_PRICES }, (_, i) => ({ value: i + 1, at: "2026-12-01T00:00:00.000Z" }));
    const next = appendEnteredPrice(full, 999, NOW.toISOString(), NOW);
    expect(next).toHaveLength(MAX_ENTERED_PRICES);
    expect(next[0].value).toBe(2);
    expect(next[next.length - 1].value).toBe(999);
  });

  it("survives damaged and blocked storage", () => {
    const key = enteredValueLogKey(HOME);
    expect(readEnteredPrices(memoryStore({ [key]: "{oops" }), HOME)).toEqual([]);
    expect(readEnteredPrices(memoryStore({ [key]: "{}" }), HOME)).toEqual([]);
    const mixed = [null, { value: "4", at: "2026-01-01" }, { value: -1, at: "2026-01-01" }, { value: 5, at: "never" }, { value: 7, at: "2026-02-01" }, { value: 6, at: "2026-01-01" }];
    expect(readEnteredPrices(memoryStore({ [key]: JSON.stringify(mixed) }), HOME).map((entry) => entry.value)).toEqual([6, 7]);
    expect(readEnteredPrices(blockedStore, HOME)).toEqual([]);
    expect(recordEnteredPrices(blockedStore, [own(400000, NOW.toISOString())], NOW)).toBe(false);
  });
});

describe("what to show", () => {
  it("shows everything that applies by default", () => {
    expect(readHiddenWatches(memoryStore(), HOME)).toEqual([]);
    expect(watchesFor("own")).toEqual(["value", "rent", "assumptions"]);
    expect(watchesFor("synced")).toEqual(WATCH_KEYS);
  });

  it("keeps choices per home, and none for the sample", () => {
    const store = memoryStore();
    expect(writeHiddenWatches(store, HOME, toggleWatch([], "rent"))).toBe(true);
    expect(readHiddenWatches(store, HOME)).toEqual(["rent"]);
    expect(readHiddenWatches(store, "local-b")).toEqual([]);
    expect(toggleWatch(["rent"], "rent")).toEqual([]);
    expect(writeHiddenWatches(store, "", ["rent"])).toBe(false);
  });

  it("ignores damaged choices and reports a refusal", () => {
    const key = monitorSettingsKey(HOME);
    expect(readHiddenWatches(memoryStore({ [key]: "[" }), HOME)).toEqual([]);
    expect(readHiddenWatches(memoryStore({ [key]: '{"hidden":"rent"}' }), HOME)).toEqual([]);
    expect(readHiddenWatches(memoryStore({ [key]: '{"hidden":["rent","x",3]}' }), HOME)).toEqual(["rent"]);
    expect(readHiddenWatches(blockedStore, HOME)).toEqual([]);
    expect(writeHiddenWatches(blockedStore, HOME, [])).toBe(false);
  });
});

describe("value over time", () => {
  const valuations = [{ propertyId: "p1", value: 500000, asOf: "2026-11-01" }, { propertyId: "p1", value: 510000, asOf: "2026-12-01" }, { propertyId: HOME, value: 1, asOf: "2026-12-01" }];

  it("never mixes entered prices with valuations", () => {
    const entered = [{ value: 400000, at: "2026-12-02T00:00:00Z" }];
    expect(valueHistory("p1", valuations, entered).map((entry) => entry.basis)).toEqual(["valuation", "valuation"]);
    expect(valueHistory(HOME, valuations, entered)).toEqual([point(400000, "2026-12-02T00:00:00Z")]);
  });

  it("compares an own home's saved price with the one before", () => {
    const points = [point(400000, "2026-12-01T00:00:00Z"), point(450000, "2026-12-02T00:00:00Z")];
    const value = homeValue(record({}), points);
    expect(value).toMatchObject({ basis: "entered", value: 450000, asOf: "2026-12-02T00:00:00Z" });
    expect(value.comparison).toMatchObject({ changeAmount: 50000, changePercent: 12.5, previousValue: 400000 });
    // Saved a moment ago and not logged yet.
    expect(homeValue(record({ value: 460000 }), points)).toMatchObject({ asOf: null, comparison: { previousValue: 450000 } });
    expect(homeValue(record({}), []).comparison).toBeNull();
  });

  it("gives an own home on starting figures no value, even with a history", () => {
    const starting = record({ value: DEFAULT_ASSUMPTIONS.homeValue, monthlyRent: DEFAULT_ASSUMPTIONS.monthlyRent });
    expect(homeValue(starting, [point(400000, "2026-12-01T00:00:00Z")])).toEqual({ basis: "entered", value: null, asOf: null, comparison: null });
  });

  it("uses the record's own movement for a loaded home", () => {
    const synced = record({ id: "p1", status: "synced", value: 510000, valuedAt: "2026-12-01", movement: { changeAmount: 10000, changePercent: 2, since: "2026-11-01" } });
    expect(homeValue(synced, []).comparison).toMatchObject({ previousValue: 500000, previousAsOf: "2026-11-01", changeAmount: 10000 });
    expect(homeValue(record({ status: "pending", value: null }), []).value).toBeNull();
  });
});

describe("freshness", () => {
  const daysAgo = (days: number) => new Date(NOW.getTime() - days * 86_400_000).toISOString();

  it("follows the documented thresholds", () => {
    const { freshDays, agingDays } = FRESHNESS_DAYS.valuation;
    expect(freshnessOf("valuation", daysAgo(freshDays), NOW)).toBe("fresh");
    expect(freshnessOf("valuation", daysAgo(freshDays + 1), NOW)).toBe("aging");
    expect(freshnessOf("valuation", daysAgo(agingDays + 1), NOW)).toBe("old");
    expect(freshnessOf("mortgage", daysAgo(20), NOW)).toBe("aging");
  });

  it("does not guess at a missing, unreadable or future date", () => {
    expect(freshnessOf("rent", null, NOW)).toBe("never");
    expect(freshnessOf("rent", "soon", NOW)).toBe("never");
    expect(freshnessOf("rent", "2027-06-01", NOW)).toBe("never");
    expect(ageInDays("2026-12-23", NOW)).toBe(0);
  });
});

describe("events", () => {
  it("calls the earliest figure a record and later ones changes", () => {
    const [first, second] = valueEvents([point(400000, "2026-12-01T00:00:00Z"), point(380000, "2026-12-15T00:00:00Z")]);
    expect(first).toMatchObject({ isChange: false, title: "Entered price: $400,000" });
    expect(second).toMatchObject({ isChange: true, title: "Entered price down $20,000" });
    expect(second.detail).toContain("$400,000 on Dec 1, 2026");
    expect(valueEvents([point(500000, "2026-12-01", "valuation")])[0].title).toBe("Computer estimate: $500,000");
    expect(valueEvents([point(400000, "2026-12-01"), point(400000.2, "2026-12-02")])).toHaveLength(1);
  });

  it("keeps to the home, avoids listing a value change twice and puts undated items last", () => {
    const points = [point(400000, "2026-12-01T00:00:00Z", "valuation"), point(410000, "2026-12-15T00:00:00Z", "valuation")];
    const feed = [feedItem({ id: "plan", kind: "renovation", asOf: null }), feedItem(), feedItem({ id: "value:x", kind: "value" }), feedItem({ id: "other", propertyId: "p2" })];
    const events = homeEvents(HOME, points, feed, []);
    expect(events.map((event) => event.id)).toEqual(["scenario:1", "history:1:2026-12-15T00:00:00Z", "history:0:2026-12-01T00:00:00Z", "plan"]);
    expect(homeEvents(HOME, points.slice(0, 1), feed, []).map((event) => event.id)).toContain("value:x");
    expect(homeEvents(HOME, points, feed, ["value", "assumptions"])).toEqual([]);
  });
});

describe("period summary", () => {
  const home = (points: ValuePoint[], feed: ReturnType<typeof feedItem>[] = []): MonitoredHome => ({ id: HOME, title: "12 Oak St", points, events: homeEvents(HOME, points, feed, []) });

  it("says so when nothing changed", () => {
    const quiet = summarisePeriod([home([point(400000, "2026-10-01T00:00:00Z")])], "month", NOW);
    expect(quiet.homes).toEqual([]);
    expect(summaryHeadline(quiet)).toBe("Nothing recorded for your properties changed in the last 30 days.");
    expect(summaryHeadline(summarisePeriod([], "week", NOW))).toBe("Nothing recorded for your properties changed in the last 7 days.");
  });

  it("does not call a first figure a change", () => {
    const summary = summarisePeriod([home([point(400000, "2026-12-20T00:00:00Z")])], "week", NOW);
    expect(summary).toMatchObject({ changeCount: 0, homes: [{ netChange: null, basis: "entered" }] });
    expect(summaryHeadline(summary)).toBe("Nothing changed in the last 7 days. A first figure was recorded for one property.");
  });

  it("measures from the last value before the period", () => {
    const points = [point(400000, "2026-11-01T00:00:00Z"), point(410000, "2026-12-10T00:00:00Z"), point(420000, "2026-12-20T00:00:00Z")];
    const week = summarisePeriod([home(points)], "week", NOW);
    expect(week.homes[0].netChange).toMatchObject({ previousValue: 410000, currentValue: 420000 });
    expect(summaryHeadline(week)).toBe("1 update across 1 property in the last 7 days.");
    const month = summarisePeriod([home(points)], "month", NOW);
    expect(month.homes[0].netChange).toMatchObject({ previousValue: 400000, currentValue: 420000 });
    expect(month.changeCount).toBe(2);
  });

  it("reports no net change when a price went back", () => {
    const points = [point(400000, "2026-11-01T00:00:00Z"), point(410000, "2026-12-18T00:00:00Z"), point(400000, "2026-12-20T00:00:00Z")];
    const week = summarisePeriod([home(points)], "week", NOW);
    expect(week.homes[0].netChange).toBeNull();
    expect(week.changeCount).toBe(2);
  });

  it("leaves out undated and future items", () => {
    expect(summarisePeriod([home([], [feedItem({ asOf: null }), feedItem({ asOf: "2027-01-01" })])], "week", NOW).homes).toEqual([]);
  });
});
