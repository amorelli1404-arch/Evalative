import { describe, expect, test } from "vitest";
import { NATIONAL_ROI_BY_PROJECT, PROJECT_TYPES, calculateProjectROI } from "./premiumTypes";
import { orderByRecovery, recoveredPercent, recoveryScale } from "./renovationRecovery";

const project = (cost: number, recovered: number) => ({ cost, recovered });

describe("recoveredPercent", () => {
  test("agrees with the published return calculation for every project type", () => {
    PROJECT_TYPES.forEach((type) => {
      const { costEstimate, valueAdded, roiPercent } = calculateProjectROI(type);
      expect(recoveredPercent(costEstimate, valueAdded)).toBe(roiPercent);
    });
  });

  test("agrees with it for a cost the reader entered", () => {
    const { valueAdded, roiPercent } = calculateProjectROI("bathroom", 31_234);

    expect(recoveredPercent(31_234, valueAdded)).toBe(roiPercent);
  });

  test("is null without a cost, because a share of nothing is not zero", () => {
    expect(recoveredPercent(0, 5_000)).toBeNull();
    expect(recoveredPercent(Number.NaN, 5_000)).toBeNull();
  });
});

describe("recoveryScale by share of cost", () => {
  test("always has room past the mark for a cost recovered in full", () => {
    const { end, fullAt } = recoveryScale([project(100, 35), project(100, 96)], "share");

    expect(end).toBe(120);
    expect(fullAt).toBeCloseTo(83.33, 1);
  });

  test("ends every cost at the 100% mark, whatever the projects cost", () => {
    const { bars, fullAt } = recoveryScale([project(9_000, 9_000), project(164_649, 58_450)], "share");

    expect(bars[0].costEnd).toBe(fullAt);
    expect(bars[1].costEnd).toBe(fullAt);
    expect(bars[0].recoveredEnd).toBeCloseTo(fullAt as number, 5);
  });

  test("grows in steps so a project past 100% still fits", () => {
    const { end, bars } = recoveryScale([project(100, 133)], "share");

    expect(end).toBe(140);
    expect(bars[0].recoveredEnd).toBeCloseTo(95, 5);
    expect(bars[0].isCut).toBe(false);
  });

  test("stops growing at 200% and says which bar is cut there", () => {
    const { end, bars } = recoveryScale([project(100, 900), project(100, 50)], "share");

    expect(end).toBe(200);
    expect(bars[0]).toMatchObject({ recoveredEnd: 100, isCut: true });
    expect(bars[1]).toMatchObject({ recoveredEnd: 25, isCut: false });
  });

  test("draws nothing for a project without a cost", () => {
    expect(recoveryScale([project(0, 4_000)], "share").bars[0]).toEqual({ costEnd: 0, recoveredEnd: 0, isCut: false });
  });
});

describe("recoveryScale in dollars", () => {
  test("makes each bar as long as the project costs, against the largest", () => {
    const { end, fullAt, bars } = recoveryScale([project(50_000, 25_000), project(200_000, 60_000)], "dollars");

    expect(end).toBe(200_000);
    expect(fullAt).toBeNull();
    expect(bars[0]).toMatchObject({ costEnd: 25, recoveredEnd: 12.5 });
    expect(bars[1]).toMatchObject({ costEnd: 100, recoveredEnd: 30 });
  });

  test("fits a recovery larger than every cost", () => {
    expect(recoveryScale([project(10_000, 40_000)], "dollars").bars[0]).toMatchObject({ costEnd: 25, recoveredEnd: 100, isCut: false });
  });

  test("does not divide by zero when nothing has a cost", () => {
    expect(recoveryScale([project(0, 0)], "dollars").bars[0]).toEqual({ costEnd: 0, recoveredEnd: 0, isCut: false });
    expect(recoveryScale([], "dollars").bars).toEqual([]);
  });
});

describe("orderByRecovery", () => {
  test("puts the largest share recovered first and a project without a cost last", () => {
    const projects = PROJECT_TYPES.map((id) => {
      const { baselineCost: cost, recoupRate } = NATIONAL_ROI_BY_PROJECT[id];
      return { id: id as string, cost, valueAdded: Math.round(cost * recoupRate) };
    });

    expect(orderByRecovery([{ id: "own", cost: 0, valueAdded: 0 }, ...projects])).toEqual(["curb_appeal", "kitchen_minor", "bathroom", "kitchen_major", "addition", "own"]);
  });

  test("leaves the list it was given as it was", () => {
    const projects = [{ id: "a", cost: 100, valueAdded: 10 }, { id: "b", cost: 100, valueAdded: 90 }];
    orderByRecovery(projects);

    expect(projects.map((entry) => entry.id)).toEqual(["a", "b"]);
  });
});
