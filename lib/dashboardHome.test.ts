import { describe, expect, test } from "vitest";
import type { Alert, DecisionJournalEntry } from "./api/client";
import type { PropertyRecord } from "./propertyRecords";
import { enteredFigures } from "./enteredFigures";
import {
  DECISION_QUESTIONS, accountInsights, describeHome, leadRecord, orderForHome, rankOpportunities, recentResearch, savedDecisions, valueLabel,
  withEnteredFiguresOnly,
} from "./dashboardHome";
import { addLocalProperty, localRow } from "./localPortfolio";
import { DEFAULT_ASSUMPTIONS, type PropertyAssumptions } from "./premiumTypes";
import { ownRecords } from "./propertyRecords";
import { computeScenarioOutcome, writeScenarios } from "./scenarioCompare";
import { isWorkspaceViewKey } from "./workspaceNav";

function alert(id: string, overrides: Partial<Alert> = {}): Alert {
  return { id, alert_type: "price_change", property_id: "a", direction: "any", threshold_pct: 5, target_rate_pct: null, is_active: true, is_triggered: false, current_value: null, ...overrides };
}

function entry(id: string, shownAt: string): DecisionJournalEntry {
  return {
    id, scenario_type: "refinance", verdict_shown: "x", card_verdict_line: "x", card_number_line: "x", card_reason_text: "x", card_next_step: "x",
    roi_percent_at_time: null, confidence_score_at_time: null, home_value_at_time: null, shown_at: shownAt, reconciliation_status: "pending",
    actual_outcome_summary: null, variance_from_prediction_pct: null, reconciled_at: null,
  };
}

function record(id: string, overrides: Partial<PropertyRecord> = {}): PropertyRecord {
  return {
    id, title: `${id} Main St`, locality: "Austin, TX", status: "synced", statusLabel: "Live data", value: 400000, monthlyCashFlow: 100, isActive: false, client: null,
    propertyType: null, bedrooms: null, bathrooms: null, livingAreaSqft: null, equity: null, monthlyRent: 2400, grossYieldPercent: 6, valuedAt: null, movement: null, purchasePrice: null, ...overrides,
  };
}

describe("rankOpportunities", () => {
  test("ranks properties by return before costs, best first", () => {
    const ranked = rankOpportunities([record("a", { grossYieldPercent: 5 }), record("b", { grossYieldPercent: 8 }), record("c", { grossYieldPercent: 6.5 })]);

    expect(ranked.map((row) => row.id)).toEqual(["b", "c", "a"]);
  });

  test("is empty with one qualifying property: one home is not a ranking", () => {
    expect(rankOpportunities([record("a")])).toEqual([]);
  });

  test("leaves out properties that are not loaded or have no yield, never reading them as zero", () => {
    const ranked = rankOpportunities([
      record("a"), record("b", { grossYieldPercent: null }), record("c", { status: "pending" }), record("d", { grossYieldPercent: 4 }),
    ]);

    expect(ranked.map((row) => row.id)).toEqual(["a", "d"]);
  });

  test("shows at most three", () => {
    const many = ["a", "b", "c", "d", "e"].map((id, index) => record(id, { grossYieldPercent: index + 1 }));

    expect(rankOpportunities(many)).toHaveLength(3);
  });
});

describe("recentResearch", () => {
  test("returns the newest entries first, up to the limit", () => {
    const entries = [entry("old", "2026-01-01T00:00:00Z"), entry("new", "2026-06-01T00:00:00Z"), entry("mid", "2026-03-01T00:00:00Z")];

    expect(recentResearch(entries, 2).map((item) => item.id)).toEqual(["new", "mid"]);
  });

  test("puts an entry with an unreadable date last and does not change the input", () => {
    const entries = [entry("bad", "not a date"), entry("good", "2026-06-01T00:00:00Z")];

    expect(recentResearch(entries).map((item) => item.id)).toEqual(["good", "bad"]);
    expect(entries[0].id).toBe("bad");
  });
});

describe("accountInsights", () => {
  test("says nothing when there is nothing to report", () => {
    expect(accountInsights([record("a")], [alert("1")])).toEqual([]);
  });

  test("counts triggered alerts that are still active", () => {
    const insights = accountInsights([], [alert("1", { is_triggered: true }), alert("2", { is_triggered: true, is_active: false })]);

    expect(insights).toHaveLength(1);
    expect(insights[0].text).toBe("1 alert has been triggered.");
    expect(insights[0].target).toBe("alerts");
  });

  test("reports failed and pending updates separately", () => {
    const insights = accountInsights([record("a", { status: "failed", monthlyCashFlow: null }), record("b", { status: "pending", monthlyCashFlow: null }), record("c", { status: "pending", monthlyCashFlow: null })], []);

    expect(insights.map((insight) => insight.id)).toEqual(["failed", "pending"]);
    expect(insights[1].text).toBe("2 properties are still loading.");
  });

  test("counts negative cash flow only among properties that have a figure", () => {
    const insights = accountInsights([record("a", { monthlyCashFlow: -200 }), record("b", { monthlyCashFlow: null }), record("c", { monthlyCashFlow: 50 })], []);

    expect(insights[0].text).toBe("1 of 2 properties with a cash-flow figure costs more each month than it brings in.");
    expect(insights[0].target).toBe("compare");
  });

  test("a home kept in this browser that runs at a loss is counted, on the user's figures", () => {
    const [insight] = accountInsights([record("local-1", { status: "own", monthlyCashFlow: -80 })], []);

    expect(insight.text).toBe("1 of 1 property with a cash-flow figure costs more each month than it brings in, on your figures.");
    expect(insight.target).toBe("properties");
    expect(insight.actionLabel).toBe("See which");
  });

  test("a mix of account and own losses opens the property list, without calling them all the user's figures", () => {
    const [insight] = accountInsights([record("a", { monthlyCashFlow: -200 }), record("local-1", { status: "own", monthlyCashFlow: -80 })], []);

    expect(insight.text).toBe("2 of 2 properties with a cash-flow figure cost more each month than they bring in.");
    expect(insight.target).toBe("properties");
  });

  test("an own home that breaks even or has no figure is not a loss, and leaves account losses in the comparison", () => {
    const own = [record("local-1", { status: "own", monthlyCashFlow: 0 }), record("local-2", { status: "own", monthlyCashFlow: null })];

    expect(accountInsights(own, [])).toEqual([]);
    expect(accountInsights([record("a", { monthlyCashFlow: -200 }), ...own], [])[0].target).toBe("compare");
  });
});

function ownHome(changes: Partial<PropertyAssumptions>): PropertyRecord {
  const assumptions = { ...DEFAULT_ASSUMPTIONS, ...changes };
  const [property] = addLocalProperty([], { name: "12 Oak St", assumptions }, new Date("2026-12-01"), "a");
  return withEnteredFiguresOnly(ownRecords([localRow(property)], null)[0], assumptions);
}

describe("withEnteredFiguresOnly", () => {
  test("a home on the starting figures has no figure of its own", () => {
    expect(enteredFigures(DEFAULT_ASSUMPTIONS)).toEqual({ price: false, rent: false, loan: false, area: false });
    expect(ownHome({})).toMatchObject({ value: null, monthlyRent: null, equity: null, monthlyCashFlow: null, grossYieldPercent: null });
  });

  test("a price alone gives neither rent, cash flow nor equity", () => {
    expect(ownHome({ homeValue: 500000 })).toMatchObject({ value: 500000, monthlyRent: null, equity: null, monthlyCashFlow: null, grossYieldPercent: null });
  });

  test("keeps what rests on entered figures", () => {
    const home = ownHome({ homeValue: 500000, monthlyRent: 3000, downPaymentPercent: 40 });
    expect(home.equity).toBe(200000);
    expect(home.monthlyCashFlow).not.toBeNull();
  });

  test("leaves account properties alone, and without the figures still drops the starting ones", () => {
    const synced = record("a", { value: DEFAULT_ASSUMPTIONS.homeValue });
    expect(withEnteredFiguresOnly(synced, undefined)).toBe(synced);
    const own = record("b", { status: "own", value: DEFAULT_ASSUMPTIONS.homeValue, monthlyRent: 3000, equity: 85000 });
    expect(withEnteredFiguresOnly(own, undefined)).toMatchObject({ value: null, monthlyRent: 3000, equity: null, monthlyCashFlow: null });
  });
});

describe("the home shown first", () => {
  const records = [record("a"), record("b", { isActive: true }), record("c")];

  test("is the chosen one, else the open one, else the first", () => {
    expect(leadRecord(records, "c")?.id).toBe("c");
    expect(leadRecord(records, "removed")?.id).toBe("b");
    expect(leadRecord([record("a"), record("c")], null)?.id).toBe("a");
    expect(leadRecord([], "a")).toBeNull();
  });

  test("leads the list", () => {
    expect(orderForHome(records, "c").map((home) => home.id)).toEqual(["c", "b", "a"]);
    expect(orderForHome(records, null)[0].id).toBe("b");
  });

  test("a price the user typed is never called a valuation", () => {
    expect(valueLabel(record("a", { status: "own" }))).toContain("Price you entered");
    expect(valueLabel(record("a", { status: "own", value: null }))).toBe("No price entered yet");
    expect(valueLabel(record("a", { valuedAt: "2026-12-10T12:00:00Z" }))).toBe("Estimated value, Dec 10, 2026");
    expect(valueLabel(record("a", { value: null, status: "pending" }))).toContain("until the update finishes");
  });

  test("is described from what is known only", () => {
    expect(describeHome(record("a", { bedrooms: 1, bathrooms: 1.5, livingAreaSqft: 1200 }))).toBe("1 bed \u00b7 1.5 baths \u00b7 1,200 sq ft");
    expect(describeHome(record("a"))).toBe("");
  });
});

describe("decisions", () => {
  const data = new Map<string, string>();
  const store = { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => void data.set(key, value) };
  const figures = { ...DEFAULT_ASSUMPTIONS, homeValue: 500000 };
  writeScenarios(store, "a", [
    { id: "s1", name: "Older", assumptions: figures, savedAt: "2026-12-01T00:00:00Z" },
    { id: "s2", name: "Newer", assumptions: { ...figures, monthlyRent: 3100 }, savedAt: "2026-12-05T00:00:00Z" },
  ]);
  writeScenarios(store, null, [{ id: "s3", name: "Sample work", assumptions: figures }]);

  test("lists saved scenarios of the listed homes with the calculators' own outcome", () => {
    const [newer, older] = savedDecisions(store, [record("a"), record("b")]);
    expect([newer.name, older.name]).toEqual(["Newer", "Older"]);
    expect(older.outcome).toEqual(computeScenarioOutcome(figures));
    expect(savedDecisions(store, [record("a")])).toHaveLength(2);
    expect(savedDecisions(store, [record("b")])).toEqual([]);
  });

  test("says which figures are still the model's", () => {
    const [newer, older] = savedDecisions(store, [record("a")]);
    expect(newer.startingFigures).toEqual([]);
    expect(older.startingFigures).toEqual(["rent"]);
  });

  test("asks at most four questions, each with a view that exists", () => {
    expect(DECISION_QUESTIONS.length).toBeLessThanOrEqual(4);
    expect(DECISION_QUESTIONS.every((item) => isWorkspaceViewKey(item.view))).toBe(true);
  });
});
