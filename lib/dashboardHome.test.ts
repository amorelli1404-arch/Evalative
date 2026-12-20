import { describe, expect, test } from "vitest";
import type { Alert, DecisionJournalEntry, PortfolioProperty } from "./api/client";
import { accountInsights, rankOpportunities, recentResearch } from "./dashboardHome";

function property(id: string, overrides: Partial<PortfolioProperty> = {}): PortfolioProperty {
  return {
    property_id: id, address_line1: `${id} Main St`, city: "Austin", state: "TX", zip_code: "78701", portfolio_group: null,
    data_sync_status: "synced", current_value: 400000, mortgage_balance: null, estimated_equity: null, monthly_rent: 2400,
    monthly_mortgage_payment: null, monthly_net_cash_flow: 100, gross_rental_yield_pct: 6, ...overrides,
  };
}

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

describe("rankOpportunities", () => {
  test("ranks synced properties by gross yield, best first", () => {
    const ranked = rankOpportunities([property("a", { gross_rental_yield_pct: 5 }), property("b", { gross_rental_yield_pct: 8 }), property("c", { gross_rental_yield_pct: 6.5 })]);

    expect(ranked.map((row) => row.id)).toEqual(["b", "c", "a"]);
  });

  test("is empty with one qualifying property: one home is not a ranking", () => {
    expect(rankOpportunities([property("a")])).toEqual([]);
  });

  test("leaves out properties that are not synced or have no yield, never reading them as zero", () => {
    const ranked = rankOpportunities([
      property("a"), property("b", { gross_rental_yield_pct: null }), property("c", { data_sync_status: "pending" }), property("d", { gross_rental_yield_pct: 4 }),
    ]);

    expect(ranked.map((row) => row.id)).toEqual(["a", "d"]);
  });

  test("shows at most three", () => {
    const many = ["a", "b", "c", "d", "e"].map((id, index) => property(id, { gross_rental_yield_pct: index + 1 }));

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
    expect(accountInsights([property("a")], [alert("1")])).toEqual([]);
  });

  test("counts triggered alerts that are still active", () => {
    const insights = accountInsights([], [alert("1", { is_triggered: true }), alert("2", { is_triggered: true, is_active: false })]);

    expect(insights).toHaveLength(1);
    expect(insights[0].text).toBe("1 alert has been triggered.");
    expect(insights[0].target).toBe("alerts");
  });

  test("reports failed and pending syncs separately", () => {
    const insights = accountInsights([property("a", { data_sync_status: "failed" }), property("b", { data_sync_status: "pending" }), property("c", { data_sync_status: "pending" })], []);

    expect(insights.map((insight) => insight.id)).toEqual(["failed", "pending"]);
    expect(insights[1].text).toBe("2 properties are still syncing.");
  });

  test("counts negative cash flow only among properties that have a figure", () => {
    const insights = accountInsights([property("a", { monthly_net_cash_flow: -200 }), property("b", { monthly_net_cash_flow: null }), property("c", { monthly_net_cash_flow: 50 })], []);

    expect(insights[0].text).toBe("1 of 2 properties with a cash-flow figure costs more each month than it brings in.");
  });
});
