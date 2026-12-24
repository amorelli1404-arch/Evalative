import { describe, expect, test } from "vitest";
import { allocateMonthlyRent } from "./rentAllocation";

const base = { monthlyRent: 2400, mortgage: 2100, runningCosts: 800, management: 190, vacancy: 120 };

describe("allocateMonthlyRent", () => {
  test("lists the outgoings largest commitment first: mortgage, running costs, management, empty months", () => {
    const { segments } = allocateMonthlyRent(base)!;

    expect(segments.map((s) => s.key)).toEqual(["mortgage", "runningCosts", "management", "vacancy"]);
    expect(segments.map((s) => s.amount)).toEqual([2100, 800, 190, 120]);
  });

  test("leaves out an outgoing of nothing", () => {
    const { segments } = allocateMonthlyRent({ ...base, management: 0, vacancy: 0 })!;

    expect(segments.map((s) => s.key)).toEqual(["mortgage", "runningCosts"]);
  });

  test("reports a shortfall when outgoings exceed the rent", () => {
    const allocation = allocateMonthlyRent(base)!;

    expect(allocation.totalOutgoings).toBe(3210);
    expect(allocation.cashFlow).toBe(-810);
    expect(allocation.shortfall).toBe(810);
    expect(allocation.surplus).toBe(0);
  });

  test("reports what is left when the rent covers everything", () => {
    const allocation = allocateMonthlyRent({ ...base, mortgage: 900 })!;

    expect(allocation.cashFlow).toBe(390);
    expect(allocation.surplus).toBe(390);
    expect(allocation.shortfall).toBe(0);
  });

  test("scales to whichever is larger, the rent or the outgoings, so shares never pass 100%", () => {
    const short = allocateMonthlyRent(base)!;
    expect(short.scale).toBe(3210);
    expect(short.rentShare).toBeCloseTo(2400 / 3210);
    expect(short.segments.reduce((sum, s) => sum + s.share, 0)).toBeCloseTo(1);

    const covered = allocateMonthlyRent({ ...base, mortgage: 900 })!;
    expect(covered.scale).toBe(2400);
    expect(covered.rentShare).toBe(1);
    expect(covered.segments.reduce((sum, s) => sum + s.share, 0)).toBeCloseTo(2010 / 2400);
  });

  test("is null with no rent", () => {
    expect(allocateMonthlyRent({ ...base, monthlyRent: 0 })).toBeNull();
  });
});
