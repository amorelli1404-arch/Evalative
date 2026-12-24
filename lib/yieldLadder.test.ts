import { describe, expect, test } from "vitest";
import { buildYieldLadder, type YieldLadderInput } from "./yieldLadder";

const base: YieldLadderInput = {
  purchasePrice: 400000,
  annualRent: 28000, // 7.0%
  vacancyLossAnnual: 1400, // 0.35
  managementAnnual: 2000, // 0.5
  annualOperatingCosts: 8600, // 2.15
  noiAnnual: 16000, // 4.0%
  annualDebtService: 24000,
  loanAmount: 320000, // 7.5% loan cost
};

describe("buildYieldLadder", () => {
  test("starts at the return before costs and ends at the return without a loan, both as a share of the price", () => {
    const { steps } = buildYieldLadder(base)!;

    expect(steps[0]).toMatchObject({ key: "gross", kind: "total", start: 0 });
    expect(steps[0].end).toBeCloseTo(7.0);
    expect(steps.at(-1)).toMatchObject({ key: "capRate", kind: "total", start: 0 });
    expect(steps.at(-1)!.end).toBeCloseTo(4.0);
  });

  test("each deduction picks up where the one before left off", () => {
    const { steps } = buildYieldLadder(base)!;
    const [gross, vacancy, management, running] = steps;

    expect(vacancy).toMatchObject({ key: "vacancy", kind: "deduction" });
    expect(vacancy.end).toBeCloseTo(gross.end);
    expect(vacancy.start).toBeCloseTo(6.65);
    expect(management.end).toBeCloseTo(vacancy.start);
    expect(management.start).toBeCloseTo(6.15);
    expect(running.end).toBeCloseTo(management.start);
    expect(running.start).toBeCloseTo(4.0);
    expect(vacancy.percent).toBeCloseTo(0.35);
  });

  test("leaves out a deduction of nothing", () => {
    const { steps } = buildYieldLadder({ ...base, managementAnnual: 0, noiAnnual: 18000 })!;

    expect(steps.map((s) => s.key)).toEqual(["gross", "vacancy", "running", "capRate"]);
  });

  test("gives the yearly loan payments as a share of the loan", () => {
    expect(buildYieldLadder(base)!.loanCostPercent).toBeCloseTo(7.5);
  });

  test("reads leverage as negative when the return without a loan is under the loan cost", () => {
    expect(buildYieldLadder(base)!.leverage).toBe("negative");
  });

  test("reads leverage as positive when the return without a loan is over the loan cost", () => {
    expect(buildYieldLadder({ ...base, annualDebtService: 9600 })!.leverage).toBe("positive"); // 3.0% < 4.0%
  });

  test("reads leverage as neutral when the two are within a quarter point", () => {
    expect(buildYieldLadder({ ...base, annualDebtService: 13280 })!.leverage).toBe("neutral"); // 4.15% vs 4.0%
  });

  test("has no loan cost or leverage reading without a loan", () => {
    const ladder = buildYieldLadder({ ...base, annualDebtService: 0, loanAmount: 0 })!;

    expect(ladder.loanCostPercent).toBeNull();
    expect(ladder.leverage).toBeNull();
  });

  test("keeps a negative return without a loan when costs exceed the rent", () => {
    const ladder = buildYieldLadder({ ...base, annualOperatingCosts: 30000, noiAnnual: -5400 })!;

    expect(ladder.steps.at(-1)!.end).toBeCloseTo(-1.35);
    expect(ladder.leverage).toBe("negative");
  });

  test("is null without a price or without rent", () => {
    expect(buildYieldLadder({ ...base, purchasePrice: 0 })).toBeNull();
    expect(buildYieldLadder({ ...base, annualRent: 0 })).toBeNull();
  });
});
