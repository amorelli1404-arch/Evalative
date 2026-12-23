import { describe, expect, it } from "vitest";
import { buildResult } from "../components/marketing/decisions/demoResult";
import { rentVsBuyInsight, sellVsRentInsight } from "./decisionInsight";
import { SAMPLES } from "./marketingSamples";
import { computeMockCapitalEvaluation, computeMockEvaluation } from "./mockEvaluation";
import { DEFAULT_ASSUMPTIONS, sellVsRentBreakdown, toCapitalInputs } from "./premiumTypes";

const usd = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;

describe("marketing samples match the demo engine", () => {
  it("rent or buy: same verdict direction, figure and confidence", () => {
    const { evaluation } = computeMockCapitalEvaluation("rent_vs_buy");
    const s = SAMPLES.rent_vs_buy;
    expect(s.number).toBe(`+${usd(evaluation.value_added ?? 0)}`);
    expect(s.confidence).toBe(Math.round(evaluation.confidence_score * 100));
    expect(s.verdict.startsWith(evaluation.verdict === "buy" ? "Buying" : "Renting")).toBe(true);
  });

  it("sell or rent: same verdict direction, figure and confidence", () => {
    const { evaluation } = computeMockCapitalEvaluation("sell_vs_rent");
    const s = SAMPLES.sell_vs_rent;
    expect(s.number).toBe(`+${usd(evaluation.value_added ?? 0)}`);
    expect(s.confidence).toBe(Math.round(evaluation.confidence_score * 100));
    expect(s.verdict.startsWith(evaluation.verdict === "sell" ? "Sell" : "Rent")).toBe(true);
  });

  it("sell or rent: says so when the rent falls short of the monthly costs", () => {
    const fallsShort = sellVsRentBreakdown(toCapitalInputs(DEFAULT_ASSUMPTIONS)).rentalCashFlow < 0;
    expect(SAMPLES.sell_vs_rent.reason.includes("add money every month")).toBe(fallsShort);
  });

  it("renovation: same return, cost and value", () => {
    const { evaluation } = computeMockEvaluation("minor_kitchen_remodel");
    const s = SAMPLES.renovation_evaluation;
    expect(s.number).toBe(`${evaluation.roi_percent}%`);
    expect(s.numberCaption).toContain(usd(evaluation.cost_estimate ?? 0));
    expect(s.numberCaption).toContain(usd(evaluation.value_added ?? 0));
    expect(s.confidence).toBe(Math.round(evaluation.confidence_score * 100));
    expect(evaluation.verdict).toBe("renovate_now");
  });

  it("never prints a figure that the engine did not produce", () => {
    const engineFigures = new Set<string>();
    for (const g of ["rent_vs_buy", "sell_vs_rent"] as const) engineFigures.add(usd(computeMockCapitalEvaluation(g).evaluation.value_added ?? 0));
    const r = computeMockEvaluation("minor_kitchen_remodel").evaluation;
    engineFigures.add(usd(r.cost_estimate ?? 0));
    engineFigures.add(usd(r.value_added ?? 0));
    for (const s of Object.values(SAMPLES)) {
      const text = [s.number, s.numberCaption, s.reason, s.next].join(" ");
      for (const m of text.match(/\$[\d,]+/g) ?? []) expect(engineFigures.has(m)).toBe(true);
    }
  });
});

describe("the homepage's sample answer names what it depends on", () => {
  it("rent or buy, sell or rent: the figure, its turning point and the next step are the dashboard's own", () => {
    for (const [goal, insightOf] of [["rent_vs_buy", rentVsBuyInsight], ["sell_vs_rent", sellVsRentInsight]] as const) {
      const { influence, content } = buildResult(goal);
      const insight = insightOf(DEFAULT_ASSUMPTIONS);
      expect(influence.assumption).toBe(insight.assumption);
      expect(influence.dependence).toBe(insight.dependence);
      expect(influence.canFlip).toBe(true);
      expect(content.next).toBe(insight.check);
    }
  });

  it("renovating: from the sample's own cost and value, and it turns where the cost is just covered", () => {
    for (const [kitchen, category, other] of [["0_5yr", "minor_kitchen_remodel", "waiting"], ["never_updated", "major_kitchen_remodel", "renovating now"]] as const) {
      const { evaluation } = computeMockEvaluation(category);
      const { influence } = buildResult("renovation_evaluation", kitchen);
      expect(influence.assumption).toBe("The value the work adds");
      expect(influence.entered).toBe(usd(evaluation.value_added ?? 0));
      const [, side, turn, named] = influence.dependence.match(/^(Below|Above) about (\$[\d,]+), (.+) would come out ahead\.$/) ?? [];
      expect(turn).toBe(usd(evaluation.cost_estimate ?? 0));
      expect(side).toBe((evaluation.roi_percent ?? 0) >= 100 ? "Below" : "Above");
      expect(named).toBe(other);
    }
  });

  it("answers the question that was asked", () => {
    expect(buildResult("renovation_evaluation", "0_5yr").content.verdict).toMatch(/^Renovating/);
    expect(buildResult("renovation_evaluation", "never_updated").content.verdict).toMatch(/^Waiting/);
  });
});
