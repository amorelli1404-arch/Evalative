import { describe, expect, test } from "vitest";
import type { PortfolioSummary, Property } from "./api/client";
import {
  ADD_PROPERTY_BLOCK_COPY,
  PROPERTY_STATUS_LABELS,
  SAMPLE_PROPERTY_LABEL,
  activeRow,
  buildPropertyList,
  canAddProperty,
  savedPropertyCount,
} from "./propertyList";

function property(overrides: Partial<Property> & { id: string }): Property {
  return {
    address_line1: "1 Test Street",
    city: "Austin",
    state: "TX",
    zip_code: "78701",
    data_sync_status: "synced",
    primary_goal: "invest",
    estimated_mortgage_balance: null,
    estimated_mortgage_rate: null,
    living_area_sqft: null,
    bedrooms: null,
    bathrooms: null,
    year_built: null,
    ...overrides,
  };
}

type PortfolioEntry = PortfolioSummary["properties"][number];

function portfolioEntry(overrides: Partial<PortfolioEntry> & { property_id: string }): PortfolioEntry {
  return {
    address_line1: "1 Test Street",
    city: "Austin",
    state: "TX",
    zip_code: "78701",
    portfolio_group: null,
    data_sync_status: "synced",
    current_value: null,
    mortgage_balance: null,
    estimated_equity: null,
    monthly_rent: null,
    monthly_mortgage_payment: null,
    monthly_net_cash_flow: null,
    gross_rental_yield_pct: null,
    ...overrides,
  };
}

const oak = property({ id: "p-oak", address_line1: "12 Oak Avenue" });
const birch = property({ id: "p-birch", address_line1: "4 Birch Lane", data_sync_status: "pending" });
const cedar = property({ id: "p-cedar", address_line1: "100 Cedar Road", data_sync_status: "failed" });

describe("buildPropertyList", () => {
  test("shows only the sample property, active, when nothing is saved or connected", () => {
    const rows = buildPropertyList({ properties: [], activePropertyId: null });

    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      id: null,
      kind: "sample",
      title: SAMPLE_PROPERTY_LABEL,
      status: "sample",
      statusLabel: PROPERTY_STATUS_LABELS.sample,
      value: null,
      isActive: true,
      canOpen: false,
    });
  });

  test("leads with the sample property, then saved properties by address in natural number order", () => {
    const rows = buildPropertyList({ properties: [cedar, oak, birch], activePropertyId: null });

    expect(rows.map((row) => row.title)).toEqual([SAMPLE_PROPERTY_LABEL, "4 Birch Lane", "12 Oak Avenue", "100 Cedar Road"]);
  });

  test("keeps the same order whichever property is active", () => {
    const whenSample = buildPropertyList({ properties: [cedar, oak, birch], activePropertyId: null });
    const whenCedar = buildPropertyList({ properties: [cedar, oak, birch], activePropertyId: "p-cedar" });

    expect(whenCedar.map((row) => row.id)).toEqual(whenSample.map((row) => row.id));
  });

  test("marks exactly the connected property as active and lets every other row be opened", () => {
    const rows = buildPropertyList({ properties: [oak, birch], activePropertyId: "p-oak" });

    expect(rows.filter((row) => row.isActive).map((row) => row.id)).toEqual(["p-oak"]);
    expect(rows.filter((row) => row.canOpen).map((row) => row.id)).toEqual([null, "p-birch"]);
  });

  test("labels each update state in plain words", () => {
    const rows = buildPropertyList({ properties: [oak, birch, cedar], activePropertyId: null, includeSample: false });
    const labelById = Object.fromEntries(rows.map((row) => [row.id, row.statusLabel]));

    expect(labelById).toEqual({ "p-oak": "Live data", "p-birch": "Loading", "p-cedar": "Update failed" });
  });

  test("formats the locality from city, state and zip", () => {
    const rows = buildPropertyList({ properties: [oak], activePropertyId: null, includeSample: false });

    expect(rows[0].locality).toBe("Austin, TX 78701");
  });

  test("joins value and cash flow from the portfolio by property id", () => {
    const portfolio = {
      properties: [
        portfolioEntry({ property_id: "p-oak", current_value: 512000, monthly_net_cash_flow: -140 }),
        portfolioEntry({ property_id: "p-unlisted", current_value: 999999 }),
      ],
    };

    const rows = buildPropertyList({ properties: [oak, birch], portfolio, activePropertyId: null, includeSample: false });

    expect(rows.map((row) => [row.id, row.value, row.monthlyCashFlow])).toEqual([
      ["p-birch", null, null],
      ["p-oak", 512000, -140],
    ]);
  });

  test("keeps a missing figure null rather than zero, and keeps a real zero", () => {
    const portfolio = {
      properties: [portfolioEntry({ property_id: "p-oak", current_value: null, monthly_net_cash_flow: 0 })],
    };

    const rows = buildPropertyList({ properties: [oak], portfolio, activePropertyId: null, includeSample: false });

    expect(rows[0].value).toBeNull();
    expect(rows[0].monthlyCashFlow).toBe(0);
  });

  test("leaves figures null when the portfolio has not loaded", () => {
    const rows = buildPropertyList({ properties: [oak], portfolio: null, activePropertyId: null, includeSample: false });

    expect(rows[0]).toMatchObject({ value: null, monthlyCashFlow: null });
  });

  test("leaves out the sample row when asked", () => {
    const rows = buildPropertyList({ properties: [oak], activePropertyId: null, includeSample: false });

    expect(rows.map((row) => row.kind)).toEqual(["saved"]);
  });

  test("keeps a property listed twice only once", () => {
    const rows = buildPropertyList({ properties: [oak, { ...oak }], activePropertyId: null, includeSample: false });

    expect(rows).toHaveLength(1);
  });

  test("does not confuse an id with an object prototype name", () => {
    const odd = property({ id: "constructor", address_line1: "9 Odd Close" });

    const rows = buildPropertyList({ properties: [odd], activePropertyId: null, includeSample: false });

    expect(rows).toHaveLength(1);
    expect(rows[0].value).toBeNull();
  });

  test("does not change the arrays it is given", () => {
    const properties = Object.freeze([cedar, oak, birch]);

    const rows = buildPropertyList({ properties, activePropertyId: null });

    expect(properties.map((p) => p.id)).toEqual(["p-cedar", "p-oak", "p-birch"]);
    expect(rows).toHaveLength(4);
  });
});

describe("buildPropertyList with the demo list", () => {
  test("marks every saved row as demo and lets none be opened", () => {
    const rows = buildPropertyList({ properties: [oak, birch], activePropertyId: null, isDemo: true, includeSample: false });

    expect(rows.every((row) => row.isDemo)).toBe(true);
    expect(rows.some((row) => row.canOpen)).toBe(false);
  });

  test("never marks a demo row active, even when its id matches the connected one", () => {
    const rows = buildPropertyList({ properties: [oak], activePropertyId: "p-oak", isDemo: true });

    expect(rows.filter((row) => row.isActive)).toEqual([]);
  });

  test("keeps the sample row itself unmarked and active while no property is connected", () => {
    const rows = buildPropertyList({ properties: [oak], activePropertyId: null, isDemo: true });

    expect(rows[0]).toMatchObject({ kind: "sample", isDemo: false, isActive: true });
  });
});

describe("activeRow", () => {
  test("is the sample row while no property is connected", () => {
    const rows = buildPropertyList({ properties: [oak], activePropertyId: null });

    expect(activeRow(rows)?.kind).toBe("sample");
  });

  test("is the connected property's row", () => {
    const rows = buildPropertyList({ properties: [oak, birch], activePropertyId: "p-birch" });

    expect(activeRow(rows)?.id).toBe("p-birch");
  });

  test("is null when the connected property is not in the list yet", () => {
    const rows = buildPropertyList({ properties: [oak], activePropertyId: "p-gone" });

    expect(activeRow(rows)).toBeNull();
    expect(rows[0]).toMatchObject({ kind: "sample", isActive: false, canOpen: true });
  });
});

describe("savedPropertyCount", () => {
  test("counts real saved rows only", () => {
    const real = buildPropertyList({ properties: [oak, birch], activePropertyId: null });
    const demo = buildPropertyList({ properties: [oak, birch], activePropertyId: null, isDemo: true });

    expect(savedPropertyCount(real)).toBe(2);
    expect(savedPropertyCount(demo)).toBe(0);
    expect(savedPropertyCount([])).toBe(0);
  });
});

describe("canAddProperty", () => {
  const twoSaved = buildPropertyList({ properties: [oak, birch], activePropertyId: "p-oak" });

  test("allows another property while one is already connected", () => {
    expect(canAddProperty({ rows: twoSaved })).toEqual({ allowed: true, blockedBy: null, reason: null });
  });

  test("holds back while a connection is in flight", () => {
    const state = canAddProperty({ rows: twoSaved, isConnecting: true });

    expect(state).toEqual({ allowed: false, blockedBy: "connecting", reason: ADD_PROPERTY_BLOCK_COPY.connecting });
  });

  test("holds back at a known limit and allows below it", () => {
    expect(canAddProperty({ rows: twoSaved, maxProperties: 2 }).blockedBy).toBe("limit");
    expect(canAddProperty({ rows: twoSaved, maxProperties: 3 }).allowed).toBe(true);
  });

  test("treats a missing or non-finite limit as no limit", () => {
    expect(canAddProperty({ rows: twoSaved, maxProperties: null }).allowed).toBe(true);
    expect(canAddProperty({ rows: twoSaved, maxProperties: Number.NaN }).allowed).toBe(true);
    expect(canAddProperty({ rows: twoSaved, maxProperties: Number.POSITIVE_INFINITY }).allowed).toBe(true);
  });

  test("does not count demo rows towards a limit", () => {
    const demo = buildPropertyList({ properties: [oak, birch], activePropertyId: null, isDemo: true });

    expect(canAddProperty({ rows: demo, maxProperties: 1 }).allowed).toBe(true);
  });
});
