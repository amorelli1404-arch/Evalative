import { describe, expect, test } from "vitest";
import type { PropertyRecord } from "./propertyRecords";
import { MAX_RECENT, parseRecent, recordVisit, resolveRecent, type RecentVisit } from "./recentActivity";

const at = (day: number) => new Date(Date.UTC(2026, 5, day)).toISOString();

function visit(propertyId: string, day: number, view: RecentVisit["view"] = "overview"): RecentVisit {
  return { propertyId, view, at: at(day) };
}

function record(id: string): PropertyRecord {
  return {
    id, title: `${id} Main St`, locality: "Austin, TX", status: "own", statusLabel: "Your figures", value: 400000, monthlyCashFlow: 100, isActive: false, client: null,
    propertyType: null, bedrooms: null, bathrooms: null, livingAreaSqft: null, equity: null, monthlyRent: null, grossYieldPercent: null, valuedAt: null, movement: null, purchasePrice: null,
  };
}

describe("recordVisit", () => {
  test("keeps one entry per home, with the latest view first", () => {
    const list = [visit("a", 1), visit("b", 2, "rental"), visit("a", 3, "financial")].reduce<RecentVisit[]>(recordVisit, []);

    expect(list).toEqual([visit("a", 3, "financial"), visit("b", 2, "rental")]);
  });

  test("keeps the newest homes when the list is full and does not change its input", () => {
    const full = Array.from({ length: MAX_RECENT }, (_, index) => visit(`p${index}`, 20 - index));
    const next = recordVisit(full, visit("new", 25));

    expect(next).toHaveLength(MAX_RECENT);
    expect(next[0].propertyId).toBe("new");
    expect(next.some((entry) => entry.propertyId === `p${MAX_RECENT - 1}`)).toBe(false);
    expect(full).toHaveLength(MAX_RECENT);
    expect(full[0].propertyId).toBe("p0");
  });

  test("ignores the dashboard, the property list and a visit without a home", () => {
    const list = [visit("a", 1, "rental")];

    expect(recordVisit(list, visit("a", 2, "home"))).toEqual(list);
    expect(recordVisit(list, visit("a", 2, "properties"))).toEqual(list);
    expect(recordVisit(list, visit("a", 2, "portfolio"))).toEqual(list);
    expect(recordVisit(list, visit("a", 2, "compare"))).toEqual(list);
    expect(recordVisit(list, visit("a", 2, "listings"))).toEqual(list);
    expect(recordVisit(list, visit("a", 2, "presentation"))).toEqual(list);
    expect(recordVisit(list, visit("", 2))).toEqual(list);
  });

  test("ignores a visit with an unreadable date", () => {
    expect(recordVisit([], { propertyId: "a", view: "overview", at: "yesterday" })).toEqual([]);
  });
});

describe("parseRecent", () => {
  test("reads back what was stored", () => {
    const list = [visit("a", 3), visit("b", 2, "kitchen")];

    expect(parseRecent(JSON.stringify(list))).toEqual(list);
  });

  test("gives an empty list for nothing stored and for junk", () => {
    for (const raw of [null, "", "not json", "null", "{}", "7", "[null, 4, \"a\", {}]"]) expect(parseRecent(raw)).toEqual([]);
  });

  test("drops unknown views, bad dates and ids that are not text", () => {
    const raw = JSON.stringify([
      visit("a", 1), { ...visit("b", 2), view: "nowhere" }, { ...visit("c", 3), view: "constructor" }, { ...visit("d", 4), at: "soon" }, { ...visit("e", 5), at: 5 }, { ...visit("f", 6), propertyId: 6 },
    ]);

    expect(parseRecent(raw)).toEqual([visit("a", 1)]);
  });

  test("restores the order, the cap and one entry per home", () => {
    const many = Array.from({ length: MAX_RECENT + 3 }, (_, index) => visit(`p${index}`, index + 1));
    const parsed = parseRecent(JSON.stringify([...many, visit("p10", 1, "rental")]));

    expect(parsed).toHaveLength(MAX_RECENT);
    expect(parsed[0]).toEqual(visit("p10", 11));
    expect(parsed.filter((entry) => entry.propertyId === "p10")).toHaveLength(1);
  });
});

describe("resolveRecent", () => {
  test("joins each visit to its home, in order, and drops a removed home", () => {
    const resolved = resolveRecent([visit("b", 3), visit("gone", 2), visit("a", 1)], [record("a"), record("b")]);

    expect(resolved.map((entry) => entry.record.title)).toEqual(["b Main St", "a Main St"]);
    expect(resolved[0].visit.at).toBe(at(3));
  });
});
