import { describe, expect, test } from "vitest";
import type { MarketConditions, Notification } from "./api/client";
import { buildIntelligenceFeed, orderUpdates, readFeedWork, whyNotificationMatters, type FeedInput } from "./intelligenceFeed";
import { DEFAULT_ASSUMPTIONS } from "./premiumTypes";
import type { PropertyRecord } from "./propertyRecords";
import { customProject, defaultPlanProjects, writePlan, type PlanProject } from "./renovationPlan";
import { contractorVersionsKey, propertyReportVersionsKey } from "./propertySlots";
import { computeScenarioOutcome, formatMetricValue, writeScenarios, type NamedScenario } from "./scenarioCompare";
import { isWorkspaceViewKey } from "./workspaceNav";

const NOTHING: FeedInput = { records: [], notifications: [], open: null, scenarios: [], renovationPlans: [], reports: [] };

const record = (id: string, changes: Partial<PropertyRecord> = {}): PropertyRecord => ({
  id, title: `${id} Alder St`, locality: "Austin, TX", status: "synced", statusLabel: "Synced", value: 441000, monthlyCashFlow: null,
  isActive: false, client: null, propertyType: null, bedrooms: null, bathrooms: null, livingAreaSqft: null, equity: null, monthlyRent: null,
  grossYieldPercent: null, valuedAt: "2026-12-10T08:00:00Z", movement: null, purchasePrice: null, ...changes,
});
const moved = (id: string, changes: Partial<PropertyRecord> = {}) =>
  record(id, { movement: { changeAmount: 21000, changePercent: 5, since: "2026-06-01" }, ...changes });

const notice = (changes: Partial<Notification> = {}): Notification => ({
  id: "n1", kind: "price_change", property_id: "a", title: "Value up", body: "It rose.", previous_value: 420000, current_value: 441000,
  change_pct: 5, created_at: "2026-12-11T08:00:00Z", read_at: null, ...changes,
});

const market = (history: [string, number | null][], changes: Partial<MarketConditions> = {}): MarketConditions => ({
  zip_code: "78704", as_of_month: "2026-11", median_listing_price: null, median_listing_price_yoy_pct: null, median_listing_price_per_sqft: null,
  active_listing_count: null, active_listing_count_yoy_pct: null, median_days_on_market: null, median_days_on_market_yoy_pct: null,
  price_reduced_share: null, pending_ratio: null, low_sample_warning: false, conditions_label: null, conditions_signals: [],
  history: history.map(([month, price]) => ({ month, median_listing_price: price, median_days_on_market: null, active_listing_count: null })),
  attribution: "Realtor.com", ...changes,
});
const open = (changes: Partial<NonNullable<FeedInput["open"]>> = {}) => ({ propertyId: "a", title: "a Alder St", rentPoints: [], market: null, ...changes });
const rent = (recorded_at: string, monthly_rent: number) => ({ recorded_at, monthly_rent });

const scenario = (changes: Partial<NamedScenario> = {}): NamedScenario => ({ id: "scenario-1", name: "Bigger deposit", assumptions: DEFAULT_ASSUMPTIONS, savedAt: "2026-12-05T10:00:00Z", ...changes });
const ownProject = (id: string, cost: number, valueAdded: number): PlanProject => ({ ...customProject(id, id), cost, valueAdded });
const plan = (projects: PlanProject[], propertyId = "a") => ({ propertyId, title: "a Alder St", projects, sellingCostPercent: 6 });

const memory = (seed: Record<string, string> = {}) => {
  const data = new Map(Object.entries(seed));
  return { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => void data.set(key, value) };
};

describe("buildIntelligenceFeed", () => {
  test("is empty when nothing is known", () => {
    expect(buildIntelligenceFeed(NOTHING)).toEqual([]);
  });

  test("reports a value that moved, with both figures and the earlier date", () => {
    const [item] = buildIntelligenceFeed({ ...NOTHING, records: [moved("a")] });
    expect(item).toMatchObject({ kind: "value", propertyId: "a", propertyTitle: "a Alder St", title: "Estimated value up $21,000", asOf: "2026-12-10T08:00:00Z", view: "valuation" });
    expect(item.detail).toContain("$441,000");
    expect(item.detail).toContain("$420,000 on Jun 1, 2026");
  });

  test("says a value fell without a sign to misread", () => {
    const fell = record("a", { movement: { changeAmount: -9000, changePercent: -2, since: null } });
    expect(buildIntelligenceFeed({ ...NOTHING, records: [fell] })[0].title).toBe("Estimated value down $9,000");
  });

  test("gives no item for a value that did not move, or is unknown", () => {
    const still = record("a", { movement: { changeAmount: 0, changePercent: 0, since: "2026-06-01" } });
    expect(buildIntelligenceFeed({ ...NOTHING, records: [still, record("b"), moved("c", { value: null })] })).toEqual([]);
  });

  test("drops a value or rent change the server already reported", () => {
    const notifications = [notice(), notice({ id: "n2", kind: "rent_change", current_value: 2500 })];
    const input = { ...NOTHING, records: [moved("a")], open: open({ rentPoints: [rent("2026-10-01", 2400), rent("2026-12-01", 2500)] }) };
    expect(buildIntelligenceFeed({ ...input, notifications })).toEqual([]);
    expect(buildIntelligenceFeed({ ...input, notifications: [notice({ property_id: "b" }), notice({ current_value: 430000 })] })).toHaveLength(2);
  });

  test("compares the last two rent estimates, whatever order they arrive in", () => {
    const rentPoints = [rent("2026-12-01T00:00:00Z", 2500), rent("2026-08-01T00:00:00Z", 2000), rent("2026-10-01T00:00:00Z", 2400)];
    const [item] = buildIntelligenceFeed({ ...NOTHING, open: open({ rentPoints }) });
    expect(item).toMatchObject({ kind: "rent", title: "Rent estimate up $100 per month", asOf: "2026-12-01T00:00:00Z" });
    expect(item.detail).toContain("$2,400");
    expect(item.detail).not.toContain("local");
  });

  test("gives no rent item for one estimate, an unchanged one or an unreadable date", () => {
    const feed = (rentPoints: ReturnType<typeof rent>[]) => buildIntelligenceFeed({ ...NOTHING, open: open({ rentPoints }) });
    expect(feed([rent("2026-12-01", 2500)])).toEqual([]);
    expect(feed([rent("2026-10-01", 2500), rent("2026-12-01", 2500)])).toEqual([]);
    expect(feed([rent("soon", 2000), rent("2026-12-01", 2500)])).toEqual([]);
  });

  test("names the two months behind a market change, skipping a latest month with no figure", () => {
    const conditions = market([["2026-08", 500000], ["2026-09", 510000], ["2026-10", 520200], ["2026-11", null]]);
    const [item] = buildIntelligenceFeed({ ...NOTHING, open: open({ market: conditions }) });
    expect(item).toMatchObject({ kind: "market", title: "Typical asking price in ZIP 78704 up 2.0%", asOf: "2026-10-01", source: "Realtor.com" });
    expect(item.detail).toContain("October 2026");
    expect(item.detail).toContain("September 2026");
    expect(item.detail).toContain("not completed sales");
  });

  test("gives no market item for one month or an unchanged price, and warns about few listings", () => {
    const feed = (conditions: MarketConditions) => buildIntelligenceFeed({ ...NOTHING, open: open({ market: conditions }) });
    expect(feed(market([["2026-11", 500000]]))).toEqual([]);
    expect(feed(market([["2026-10", 500000], ["2026-11", 500000]]))).toEqual([]);
    expect(feed(market([["2026-10", 500000], ["2026-11", 510000]], { low_sample_warning: true }))[0].detail).toContain("few listings");
  });

  test("reads a scenario's outcome from the existing calculators", () => {
    const [item] = buildIntelligenceFeed({ ...NOTHING, records: [record("a")], scenarios: [{ propertyId: "a", title: "a Alder St", saved: [scenario()] }] });
    const outcome = computeScenarioOutcome(DEFAULT_ASSUMPTIONS);
    expect(item.title).toContain("Bigger deposit");
    expect(item.detail).toContain(formatMetricValue("currencyPerMonth", outcome.monthlyCashFlow));
    expect(item.detail).toContain(formatMetricValue("currency", outcome.projectedOutcome));
  });

  test("says when a browser-kept property's scenario rests on starting figures, and only on which", () => {
    const detailOf = (assumptions: NamedScenario["assumptions"], status: "own" | "synced" = "own") =>
      buildIntelligenceFeed({ ...NOTHING, records: [{ ...record("a"), status }], scenarios: [{ propertyId: "a", title: "a", saved: [scenario({ assumptions })] }] })[0].detail;
    expect(detailOf(DEFAULT_ASSUMPTIONS)).toContain("starting price and rent, which you had not changed.");
    expect(detailOf({ ...DEFAULT_ASSUMPTIONS, homeValue: 300000 })).toContain("starting rent, which");
    expect(detailOf({ ...DEFAULT_ASSUMPTIONS, homeValue: 300000, monthlyRent: 1900 })).not.toContain("starting");
    expect(detailOf(DEFAULT_ASSUMPTIONS, "synced")).not.toContain("starting");
  });

  test("lists a scenario saved without a date, after every dated item", () => {
    const saved = [scenario({ id: "scenario-1", savedAt: undefined }), scenario({ id: "scenario-2", name: "Lower rent" })];
    const feed = buildIntelligenceFeed({ ...NOTHING, records: [moved("a", { valuedAt: "2020-01-01" })], scenarios: [{ propertyId: "a", title: "a", saved }] });
    expect(feed.map((item) => item.asOf)).toEqual(["2026-12-05T10:00:00Z", "2020-01-01", null]);
  });

  test("lists a renovation plan only once the user's own project is picked and complete", () => {
    const feed = (projects: PlanProject[]) => buildIntelligenceFeed({ ...NOTHING, records: [record("a")], renovationPlans: [plan(projects)] });
    const national = defaultPlanProjects();
    expect(feed(national)).toEqual([]);
    expect(feed(national.map((project) => ({ ...project, isSelected: true })))).toEqual([]);
    expect(feed([{ ...ownProject("roof", 10000, 14000), isSelected: false }])).toEqual([]);
    expect(feed([...national.map((project) => ({ ...project, isSelected: true })), ownProject("roof", 0, 0)])).toEqual([]);
    const [item] = feed([ownProject("roof", 10000, 14000)]);
    expect(item).toMatchObject({ kind: "renovation", asOf: null });
    expect(item.detail).toContain("$3,160 ahead");
    expect(item.detail).toContain("Carrying costs during the work are not included");
    expect(item.detail).not.toContain("national");
  });

  test("says when a plan mixes in survey figures or leaves a project out", () => {
    const projects = [{ ...defaultPlanProjects()[0], isSelected: true }, ownProject("roof", 10000, 14000), ownProject("floor", 0, 0)];
    const [item] = buildIntelligenceFeed({ ...NOTHING, records: [record("a")], renovationPlans: [plan(projects)] });
    expect(item.detail).toContain("national survey figures");
    expect(item.detail).toContain("1 selected project is not counted");
  });

  test("lists each saved version of a property report", () => {
    const report = { propertyId: "a", title: "a Alder St", version: 2, savedAt: "2026-12-01T00:00:00Z" };
    const feed = buildIntelligenceFeed({ ...NOTHING, records: [record("a")], reports: [report, { ...report, version: 1 }] });
    expect(feed.map((item) => [item.title, item.view])).toEqual([["Property report, version 2 saved", "export"], ["Property report, version 1 saved", "export"]]);
    expect(new Set(feed.map((item) => item.id)).size).toBe(2);
  });

  test("never lists work that belongs to no listed property, such as the sample's", () => {
    const feed = buildIntelligenceFeed({
      ...NOTHING,
      records: [record("a")],
      scenarios: [{ propertyId: "sample", title: "Sample", saved: [scenario()] }],
      renovationPlans: [plan([ownProject("roof", 10000, 14000)], "sample")],
      reports: [{ propertyId: "sample", title: "Sample", version: 1, savedAt: "2026-12-01T00:00:00Z" }],
    });
    expect(feed).toEqual([]);
  });

  test("puts the newest first and keeps the given order for equal dates", () => {
    const feed = buildIntelligenceFeed({ ...NOTHING, records: [moved("a"), moved("b", { valuedAt: "2026-12-12" }), moved("c"), moved("d", { valuedAt: "not a date" })] });
    expect(feed.map((item) => item.propertyId)).toEqual(["b", "a", "c", "d"]);
  });

  test("only opens views the workspace has", () => {
    const feed = buildIntelligenceFeed({
      ...NOTHING,
      records: [moved("a")],
      open: open({ rentPoints: [rent("2026-10-01", 2400), rent("2026-12-01", 2500)], market: market([["2026-10", 1000], ["2026-11", 1100]]) }),
      scenarios: [{ propertyId: "a", title: "a", saved: [scenario()] }],
      renovationPlans: [plan([ownProject("roof", 10000, 14000)])],
      reports: [{ propertyId: "a", title: "a", version: 1, savedAt: "2026-12-01T00:00:00Z" }],
    });
    expect(feed).toHaveLength(6);
    expect(feed.every((item) => isWorkspaceViewKey(item.view) && item.source !== "" && item.actionLabel !== "")).toBe(true);
    // One plain reason per kind, with no figure of its own.
    const reasons = [...feed.map((item) => item.whyItMatters), whyNotificationMatters("mortgage_rate")];
    expect(new Set(reasons).size).toBe(7);
    expect(reasons.every((reason) => reason.length > 40 && !/[0-9$%]/.test(reason))).toBe(true);
  });
});

describe("orderUpdates", () => {
  test("merges notifications and feed items, newest first, notifications first on a tie", () => {
    const feed = buildIntelligenceFeed({ ...NOTHING, records: [moved("a", { valuedAt: "2026-12-11T08:00:00Z" }), moved("b", { valuedAt: "2026-12-12" }), moved("c", { valuedAt: null })] });
    const merged = orderUpdates([notice({ current_value: 1 })], feed);
    expect(merged.map((entry) => entry.key)).toEqual(["value:b", "notification:n1", "value:a", "value:c"]);
  });
});

describe("readFeedWork", () => {
  test("reads each listed property's work and nothing from the sample", () => {
    const store = memory();
    writeScenarios(store, "a", [scenario()]);
    writeScenarios(store, null, [scenario({ name: "Sample work" })]);
    writePlan(store, null, [ownProject("roof", 10000, 14000)]);
    const work = readFeedWork(store, [record("a"), record("b")], () => 6);
    expect(work.scenarios.map((entry) => entry.saved.map((saved) => saved.name))).toEqual([["Bigger deposit"], []]);
    expect(buildIntelligenceFeed({ ...NOTHING, ...work, records: [record("a"), record("b")] }).map((item) => item.kind)).toEqual(["scenario"]);
  });

  test("lists a saved property report by the property's name, and none of the removed contractor reports", () => {
    const overview = { id: "overview", number: 1, title: "Property overview", demoTag: null, startsNewPage: false, rows: [], chart: null, tables: [], lists: [], notes: [] };
    const report = { title: "Report", fileName: "report", generatedOn: "Dec 2, 2026", isDemo: false, banner: null, disclaimer: "Estimate only.", sections: [overview], personalisation: { preparedBy: [], website: null, notes: [] } };
    const store = memory({
      [propertyReportVersionsKey("a")]: JSON.stringify([{ version: 3, savedAt: "2026-12-02T00:00:00Z", report, layout: {} }]),
      [contractorVersionsKey("a")]: JSON.stringify([{ version: 1, savedAt: "2026-12-02T00:00:00Z", report: { kind: "kitchen", title: "Kitchen renovation" } }]),
    });
    const feed = buildIntelligenceFeed({ ...NOTHING, records: [record("a")], ...readFeedWork(store, [record("a")], () => 6) });
    expect(feed).toHaveLength(1);
    expect(feed[0]).toMatchObject({ propertyId: "a", propertyTitle: "a Alder St", title: "Property report, version 3 saved", view: "export" });
  });

  test("uses each property's own selling costs and survives damaged or blocked storage", () => {
    const store = memory();
    writePlan(store, "b", [ownProject("roof", 10000, 14000)]);
    const work = readFeedWork(store, [record("a"), record("b")], (id) => (id === "b" ? 7 : 5));
    expect(work.renovationPlans.find((entry) => entry.propertyId === "b")?.sellingCostPercent).toBe(7);
    const blocked = { getItem: () => { throw new Error("blocked"); }, setItem: () => undefined };
    expect(buildIntelligenceFeed({ ...NOTHING, records: [record("a")], ...readFeedWork(blocked, [record("a")], () => 6) })).toEqual([]);
  });
});
