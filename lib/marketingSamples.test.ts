import { describe, expect, it } from "vitest";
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
