import { describe, expect, test } from "vitest";
import { gradeRisk, type RiskGradeInput } from "./riskGrade";

const SOUND: RiskGradeInput = { monthlyCashFlow: 250, dscr: 1.4, priceAboveValuePercent: -2, loanToValuePercent: 75, vacancyPercent: 5 };

describe("gradeRisk", () => {
  test("grades a deal with no warning signs Low, with no reasons", () => {
    expect(gradeRisk(SOUND)).toEqual({ grade: "low", points: 0, factors: [] });
  });

  test("a single mild sign stays Low", () => {
    const result = gradeRisk({ ...SOUND, vacancyPercent: 0 });

    expect(result.grade).toBe("low");
    expect(result.factors.map((factor) => factor.id)).toEqual(["vacancy"]);
  });

  test("negative cash flow alone is Moderate and states the shortfall in dollars", () => {
    const result = gradeRisk({ ...SOUND, monthlyCashFlow: -643 });

    expect(result.grade).toBe("moderate");
    expect(result.factors[0].text).toContain("$643 a month");
  });

  test("negative cash flow, thin debt cover and no allowance for empty months together are High", () => {
    const result = gradeRisk({ ...SOUND, monthlyCashFlow: -643, dscr: 0.7, vacancyPercent: 0 });

    expect(result.points).toBe(5);
    expect(result.grade).toBe("high");
  });

  test("debt cover between 1.0x and 1.2x counts once, below 1.0x twice", () => {
    expect(gradeRisk({ ...SOUND, dscr: 1.1 }).points).toBe(1);
    expect(gradeRisk({ ...SOUND, dscr: 0.9 }).points).toBe(2);
  });

  test("an asking price above the estimate counts by how far above it is", () => {
    expect(gradeRisk({ ...SOUND, priceAboveValuePercent: 2 }).points).toBe(0);
    expect(gradeRisk({ ...SOUND, priceAboveValuePercent: 6 }).points).toBe(1);
    expect(gradeRisk({ ...SOUND, priceAboveValuePercent: 14 }).points).toBe(2);
  });

  test("high leverage counts above 80% and again above 90%", () => {
    expect(gradeRisk({ ...SOUND, loanToValuePercent: 80 }).points).toBe(0);
    expect(gradeRisk({ ...SOUND, loanToValuePercent: 85 }).points).toBe(1);
    expect(gradeRisk({ ...SOUND, loanToValuePercent: 95 }).points).toBe(2);
  });

  test("missing figures add nothing rather than being read as zero", () => {
    expect(gradeRisk({ ...SOUND, dscr: null, priceAboveValuePercent: null, loanToValuePercent: null }).points).toBe(0);
  });

  test("lists the heaviest reasons first", () => {
    const result = gradeRisk({ ...SOUND, vacancyPercent: 0, monthlyCashFlow: -100 });

    expect(result.factors.map((factor) => factor.id)).toEqual(["cash_flow", "vacancy"]);
  });
});
