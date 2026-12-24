import { describe, expect, it } from "vitest";
import { COMPARISONS, WORKED_EXAMPLE } from "../components/marketing/home/comparisons";
import { DASHBOARD_VIEWS } from "../components/marketing/dashboard/views";
import { decideAll, refinanceInputsFrom, renovateVsSellInputsFrom } from "./decisions";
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

describe("the homepage's sample comparisons", () => {
  const reports = decideAll(DEFAULT_ASSUMPTIONS, renovateVsSellInputsFrom(DEFAULT_ASSUMPTIONS, "kitchen_minor"), refinanceInputsFrom(DEFAULT_ASSUMPTIONS));

  it("are the dashboard's own four decisions, answers and amounts", () => {
    expect(COMPARISONS.map(({ id }) => id)).toEqual(["rent_vs_buy", "sell_vs_rent", "renovate_vs_sell", "refinance"]);
    COMPARISONS.forEach((comparison, i) => {
      const report = reports[i];
      if (report.status !== "ok") throw new Error(`${report.id} has no answer`);
      expect(comparison.answer).toBe(report.recommendation);
      expect(comparison.difference).toContain(usd(report.advantage));
      expect(comparison.bars.filter(({ isAhead }) => isAhead)).toHaveLength(1);
      expect(Math.max(...comparison.bars.map(({ percent }) => percent))).toBe(100);
    });
  });

  it("the better bar is the one its caption calls better", () => {
    for (const { measure, bars } of COMPARISONS) {
      const ahead = bars.find(({ isAhead }) => isAhead)?.percent ?? 0;
      const other = bars.find(({ isAhead }) => !isAhead)?.percent ?? 0;
      expect(ahead < other, measure).toBe(measure.endsWith("Lower is better."));
    }
  });

  it("the calculation shown line by line ends at the same answer", () => {
    expect(COMPARISONS[0].difference).toContain(WORKED_EXAMPLE.difference);
    expect(COMPARISONS[0].bars.map(({ amount }) => amount)).toEqual([WORKED_EXAMPLE.rentTotal, WORKED_EXAMPLE.buyTotal]);
    expect(DASHBOARD_VIEWS[0].text).toContain(WORKED_EXAMPLE.difference);
  });
});
