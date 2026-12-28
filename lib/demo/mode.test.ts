import { describe, expect, it } from "vitest";
import { DEFAULT_ASSUMPTIONS } from "../premiumTypes";
import {
  DEMO_EXPLANATION,
  DEMO_ID_PREFIX,
  DEMO_LABEL,
  isDemoAttribution,
  isDemoId,
  resolveAccountListSource,
  resolveDataSource,
  restoreSeededAssumptions,
  snapshotSeededAssumptions,
  toRealPropertyId,
} from "./mode";

describe("resolveDataSource", () => {
  it("returns demo when no property is connected", () => {
    expect(resolveDataSource(null, undefined)).toBe("demo");
    expect(resolveDataSource(undefined, undefined)).toBe("demo");
  });

  it("treats an empty property id as no property", () => {
    expect(resolveDataSource("", "synced")).toBe("demo");
  });

  it("returns live only when the connected property is loaded", () => {
    expect(resolveDataSource("prop-1", "synced")).toBe("live");
  });

  it("returns none, never demo, while a connected property is still loading", () => {
    expect(resolveDataSource("prop-1", "pending")).toBe("none");
  });

  it("returns none, never demo, when a connected property failed to load", () => {
    expect(resolveDataSource("prop-1", "failed")).toBe("none");
  });

  it("returns none before the connected property's record has loaded", () => {
    expect(resolveDataSource("prop-1", undefined)).toBe("none");
    expect(resolveDataSource("prop-1", null)).toBe("none");
  });

  it("ignores a update status when there is no property id", () => {
    expect(resolveDataSource(null, "synced")).toBe("demo");
  });
});

describe("resolveAccountListSource", () => {
  it("returns live whenever the real request has data, connected or not", () => {
    expect(resolveAccountListSource({ propertyId: null, hasRealData: true, isLoading: false })).toBe("live");
    expect(resolveAccountListSource({ propertyId: "prop-1", hasRealData: true, isLoading: false })).toBe("live");
  });

  it("keeps real data even while it is revalidating", () => {
    expect(resolveAccountListSource({ propertyId: null, hasRealData: true, isLoading: true })).toBe("live");
  });

  it("returns demo when nothing is connected and the request settled without data", () => {
    expect(resolveAccountListSource({ propertyId: null, hasRealData: false, isLoading: false })).toBe("demo");
  });

  it("returns none while the first load is in flight so demo rows never flash", () => {
    expect(resolveAccountListSource({ propertyId: null, hasRealData: false, isLoading: true })).toBe("none");
  });

  it("never returns demo when a property is connected", () => {
    expect(resolveAccountListSource({ propertyId: "prop-1", hasRealData: false, isLoading: false })).toBe("none");
  });

  it("withholds demo rows when the reader's own list failed to load", () => {
    expect(resolveAccountListSource({ propertyId: null, hasRealData: false, isLoading: false, hasFailed: true })).toBe("none");
  });

  it("withholds demo rows when a joined list has real data", () => {
    const state = { propertyId: null, hasRealData: false, isLoading: false, relatedListHasRealData: true };
    expect(resolveAccountListSource(state)).toBe("none");
  });
});

describe("demo ids", () => {
  it("recognizes ids created by lib/demo", () => {
    expect(isDemoId(`${DEMO_ID_PREFIX}property-1`)).toBe(true);
  });

  it("does not flag a backend id, null or undefined", () => {
    expect(isDemoId("3f1c2a9e-0000-4000-8000-000000000000")).toBe(false);
    expect(isDemoId(null)).toBe(false);
    expect(isDemoId(undefined)).toBe(false);
  });

  it("passes a real id through and drops demo, empty and missing ids", () => {
    expect(toRealPropertyId("prop-1")).toBe("prop-1");
    expect(toRealPropertyId(`${DEMO_ID_PREFIX}property-1`)).toBeUndefined();
    expect(toRealPropertyId("")).toBeUndefined();
    expect(toRealPropertyId(null)).toBeUndefined();
  });
});

describe("demo labels", () => {
  it("exports a label and a one-sentence explanation for the UI", () => {
    expect(DEMO_LABEL).toBe("Sample data");
    expect(DEMO_EXPLANATION.length).toBeGreaterThan(20);
    expect(DEMO_EXPLANATION).toMatch(/not real/);
  });

  it("recognizes a demo attribution by its prefix only", () => {
    expect(isDemoAttribution("Sample data — example")).toBe(true);
    expect(isDemoAttribution("Source: not Sample data")).toBe(false);
  });
});

describe("restoreSeededAssumptions", () => {
  const sample = DEFAULT_ASSUMPTIONS;
  const afterSeeding = { ...sample, homeValue: 910000, livingAreaSqft: 2650, interestRatePercent: 7.15, monthlyRent: 3100 };

  it("puts back the three fields a real property overwrote", () => {
    const restored = restoreSeededAssumptions(afterSeeding, snapshotSeededAssumptions(sample));

    expect(restored.homeValue).toBe(sample.homeValue);
    expect(restored.livingAreaSqft).toBe(sample.livingAreaSqft);
    expect(restored.interestRatePercent).toBe(sample.interestRatePercent);
  });

  it("keeps the user's edits to every other figure", () => {
    const restored = restoreSeededAssumptions(afterSeeding, snapshotSeededAssumptions(sample));

    expect(restored.monthlyRent).toBe(3100);
  });

  it("returns the figures unchanged when there is no snapshot", () => {
    expect(restoreSeededAssumptions(afterSeeding, null)).toBe(afterSeeding);
  });

  it("does not mutate its input", () => {
    const before = { ...afterSeeding };

    restoreSeededAssumptions(afterSeeding, snapshotSeededAssumptions(sample));

    expect(afterSeeding).toEqual(before);
  });
});
