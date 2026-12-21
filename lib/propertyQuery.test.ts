import { describe, expect, test } from "vitest";
import { DEFAULT_PROPERTY_QUERY, NO_CLIENT, activeFilterCount, applyPropertyQuery, clientFilter, isSameQuery, parsePropertyQuery, type PropertyQuery } from "./propertyQuery";
import type { PropertyRecord } from "./propertyRecords";

const record = (id: string, overrides: Partial<PropertyRecord> = {}): PropertyRecord => ({
  id, title: `${id} Main St`, locality: "Austin, TX", status: "synced", statusLabel: "Live data", value: 100, monthlyCashFlow: null, isActive: false, client: null,
  propertyType: null, bedrooms: null, bathrooms: null, livingAreaSqft: null, equity: null, monthlyRent: null, grossYieldPercent: null, valuedAt: null, movement: null, purchasePrice: null, ...overrides,
});
const ids = (records: PropertyRecord[], query: Partial<PropertyQuery>) => applyPropertyQuery(records, { ...DEFAULT_PROPERTY_QUERY, ...query }).map((r) => r.id);

describe("applyPropertyQuery", () => {
  const list = [
    record("10", { value: 300, monthlyCashFlow: 50, client: "Rivera" }),
    record("9", { value: null, monthlyCashFlow: -10, status: "failed" }),
    record("2", { value: 500, status: "own", locality: "Reno, NV" }),
  ];

  test("sorts addresses by number, not as text", () => expect(ids(list, {})).toEqual(["2", "9", "10"]));
  test("puts rows without the sorted figure last", () => expect(ids(list, { sort: "value" })).toEqual(["2", "10", "9"]));
  test("needs every word typed, across address, city and client", () => {
    expect(ids(list, { text: "main rivera" })).toEqual(["10"]);
    expect(ids(list, { text: "reno rivera" })).toEqual([]);
  });
  test("a cash-flow filter never matches a row without the figure", () => {
    expect(ids(list, { cash: "positive" })).toEqual(["10"]);
    expect(ids(list, { cash: "negative" })).toEqual(["9"]);
  });
  test("filters by status and client", () => {
    expect(ids(list, { status: "own" })).toEqual(["2"]);
    expect(ids(list, { client: clientFilter("Rivera") })).toEqual(["10"]);
    expect(ids(list, { client: NO_CLIENT })).toEqual(["2", "9"]);
  });
  test("does not change the list it was given", () => {
    ids(list, { sort: "value" });
    expect(list.map((r) => r.id)).toEqual(["10", "9", "2"]);
  });
});

describe("parsePropertyQuery", () => {
  test("replaces each unusable field with its default and keeps the rest", () => {
    expect(parsePropertyQuery({ text: 5, status: "constructor", sort: "yield", client: "bad", layout: "table" })).toEqual({ ...DEFAULT_PROPERTY_QUERY, sort: "yield", layout: "table" });
    expect(parsePropertyQuery(null)).toEqual(DEFAULT_PROPERTY_QUERY);
  });
  test("a stored query reads back the same", () => {
    const query: PropertyQuery = { text: "elm", status: "own", cash: "negative", client: clientFilter("A"), sort: "change", layout: "table" };
    expect(isSameQuery(parsePropertyQuery(JSON.parse(JSON.stringify(query))), query)).toBe(true);
  });
});

test("only filters that hide rows are counted", () => {
  expect(activeFilterCount({ ...DEFAULT_PROPERTY_QUERY, sort: "value", layout: "table", text: "  " })).toBe(0);
  expect(activeFilterCount({ ...DEFAULT_PROPERTY_QUERY, text: "a", status: "own" })).toBe(2);
});
