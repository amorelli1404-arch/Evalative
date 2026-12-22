import { describe, expect, it } from "vitest";
import { checkAppreciation, checkInterestRate } from "./marketRealityCheck";

const series = (geography: string, name: string, yoy: number | null, fiveYr: number | null) => ({
  geography, name, yoy_change_pct: yoy, annualized_5yr_pct: fiveYr,
});

describe("checkAppreciation", () => {
  const trend = { neighborhood: series("tract", "Tract 48453001311", 5.62, 6.42), metro: series("metro", "Austin metro", -2.21, 0.36) };

  it("lists every real reference for the assumption", () => {
    const r = checkAppreciation(4.2, trend)!;
    expect(r.references.map((x) => x.value)).toEqual([6.42, 5.62, 0.36, -2.21]);
  });

  it("calls an assumption inside the local range 'within'", () => {
    expect(checkAppreciation(4.2, trend)!.position).toBe("within");
  });

  it("flags an assumption above every local reference", () => {
    expect(checkAppreciation(8, trend)!.position).toBe("above");
  });

  it("flags an assumption below every local reference", () => {
    expect(checkAppreciation(-3, trend)!.position).toBe("below");
  });

  it("skips missing figures and returns null when there are none", () => {
    expect(checkAppreciation(4, { neighborhood: null, metro: series("state", "Texas", null, 3) })!.references).toHaveLength(1);
    expect(checkAppreciation(4, { neighborhood: null, metro: null })).toBeNull();
  });
});

describe("checkInterestRate", () => {
  const rates = {
    current_rate_percent: 7.15,
    points: [6.1, 6.5, 7.4, 7.15].map((rate_percent, i) => ({ week_ending: `2026-0${i + 1}-01`, rate_percent })),
  };

  it("reports today's average rate and the 52-week range", () => {
    const r = checkInterestRate(6.5, rates)!;
    expect(r.current).toBe(7.15);
    expect(r.low).toBe(6.1);
    expect(r.high).toBe(7.4);
    expect(r.gapPctPoints).toBeCloseTo(-0.65, 2);
    expect(r.latestWeek).toBe("2026-04-01");
  });

  it("says whether the assumed rate is below, near or above today's average", () => {
    expect(checkInterestRate(6.5, rates)!.position).toBe("below");
    expect(checkInterestRate(7.2, rates)!.position).toBe("near");
    expect(checkInterestRate(7.9, rates)!.position).toBe("above");
  });

  it("returns null without rate history", () => {
    expect(checkInterestRate(6.5, null)).toBeNull();
    expect(checkInterestRate(6.5, { ...rates, points: [] })).toBeNull();
  });
});
