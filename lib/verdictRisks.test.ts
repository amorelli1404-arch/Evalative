import { describe, expect, it } from "vitest";
import { gradeRisk } from "./riskGrade";
import { listRiskPoints, listStrengthPoints } from "./verdictRisks";
import type { AssessmentFinding } from "./workspaceAnalytics";

const finding = (key: AssessmentFinding["key"], direction: AssessmentFinding["direction"], text = `${key} text`): AssessmentFinding => ({ key, direction, text });
const signs = gradeRisk({ monthlyCashFlow: -643, dscr: 0.8, priceAboveValuePercent: 12, loanToValuePercent: 95, vacancyPercent: 0 }).factors;

describe("listRiskPoints", () => {
  it("reports each problem once when a finding and a warning sign agree", () => {
    const points = listRiskPoints([finding("cash_flow", "against"), finding("debt_cover", "against"), finding("value_gap", "against")], signs, { reliability: "high" });
    expect(points.map((point) => point.id).sort()).toEqual(["cash_flow", "debt_cover", "sign:leverage", "sign:vacancy", "value_gap"]);
  });

  it("uses the shortfall sentence that carries the figure", () => {
    const [point] = listRiskPoints([finding("cash_flow", "against")], signs, { reliability: "high" });
    expect(point.evidence).toContain("$643");
    expect(point.isWarningSign).toBe(true);
  });

  it("keeps a warning sign no finding mentions", () => {
    const points = listRiskPoints([], signs, { reliability: "high" });
    expect(points).toHaveLength(signs.length);
    expect(points.every((point) => point.isWarningSign)).toBe(true);
  });

  it("keeps the order the findings came in and ignores those in favor", () => {
    const points = listRiskPoints([finding("yield", "against"), finding("cash_flow", "for"), finding("reliability", "against")], [], { reliability: "low" });
    expect(points.map((point) => point.id)).toEqual(["yield", "reliability"]);
  });

  it("calls sample figures sample figures, not thin evidence", () => {
    expect(listRiskPoints([finding("reliability", "against")], [], { reliability: "sample" })[0].title).toBe("Sample figures");
    expect(listRiskPoints([finding("reliability", "against")], [], { reliability: "low" })[0].title).toBe("Little evidence for the value");
  });

  it("says the verdict is held back only when it is", () => {
    const meaningWhen = (isCapped: boolean) => listRiskPoints([finding("reliability", "against")], [], { reliability: "low", isCapped })[0].meaning;
    expect(meaningWhen(true)).toContain("held back");
    expect(meaningWhen(false)).not.toContain("held back");
  });

  it("does not call a home the reader saved a sample", () => {
    const [point] = listRiskPoints([finding("reliability", "against")], [], { reliability: "sample", isOwnFigures: true });
    expect(point.title).toBe("Sample homes");
    expect(point.evidence).toContain("compared with sample listings");
  });

  it("is empty when nothing speaks against the purchase", () => {
    expect(listRiskPoints([finding("yield", "for")], [], { reliability: "high" })).toEqual([]);
  });
});

describe("listStrengthPoints", () => {
  it("lists only findings in favor, with the engine's own evidence", () => {
    const points = listStrengthPoints([finding("yield", "for", "Return before costs of 9.0% is strong."), finding("cash_flow", "against")]);
    expect(points).toHaveLength(1);
    expect(points[0].evidence).toBe("Return before costs of 9.0% is strong.");
  });
});
