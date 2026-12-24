/**
 * lib/workspaceAnalytics.test.ts
 *
 * Hand-checkable reference cases for the property-workspace analytics:
 * yield metrics, comparable-implied value range, the valuation spectrum
 * geometry and the transparent investment assessment score.
 */

import { describe, expect, it } from "vitest";
import type { CompProperty, FinancingInputs } from "./premiumTypes";
import {
  ASSESSMENT_CAP_REASON,
  ASSESSMENT_MAX_POINTS,
  buildValuationSpectrum,
  calculateAcquisitionCosts,
  calculateCompImpliedRange,
  calculateInvestmentAssessment,
  calculateYieldMetrics,
  estimateRoundingStep,
  rankAssessmentReasons,
  roundEstimate,
  selectMainRisks,
  selectStrongestReasons,
  type AssessmentInput,
} from "./workspaceAnalytics";

const CASH_PURCHASE: FinancingInputs = {
  purchasePrice: 400000,
  interestRatePercent: 0,
  loanTermYears: 30,
  downPaymentPercent: 100,
  annualHoa: 1200,
  annualInsurance: 1200,
  annualMaintenancePercent: 1,
  annualPropertyTaxPercent: 1,
  monthlyRentalEstimate: 3000,
};

describe("calculateYieldMetrics", () => {
  it("computes gross and return after costs from rent, operating costs and price", () => {
    const m = calculateYieldMetrics(CASH_PURCHASE);
    // rent 36,000; opex = 1,200 + 1,200 + 4,000 + 4,000 = 10,400
    expect(m.annualRent).toBe(36000);
    expect(m.annualOperatingCosts).toBeCloseTo(10400, 6);
    expect(m.noiAnnual).toBeCloseTo(25600, 6);
    expect(m.grossYieldPercent).toBeCloseTo(9, 6);
    expect(m.netYieldPercent).toBeCloseTo(6.4, 6);
  });

  it("returns null DSCR when there is no debt service", () => {
    expect(calculateYieldMetrics(CASH_PURCHASE).dscr).toBeNull();
  });

  it("computes DSCR as NOI over mortgage payments a year", () => {
    // 0% interest, 50% down -> 200,000 / 360 payments = 555.56/mo -> 6,666.67/yr
    const m = calculateYieldMetrics({ ...CASH_PURCHASE, downPaymentPercent: 50 });
    expect(m.annualDebtService).toBeCloseTo(6666.6667, 3);
    expect(m.dscr).toBeCloseTo(25600 / 6666.6667, 4);
  });

  it("returns zero yields rather than dividing by a zero price", () => {
    const m = calculateYieldMetrics({ ...CASH_PURCHASE, purchasePrice: 0 });
    expect(m.grossYieldPercent).toBe(0);
    expect(m.netYieldPercent).toBe(0);
  });
});

function comp(id: string, salePrice: number, sqft: number, included = true): CompProperty {
  return { id, addressLabel: id, salePrice, sqft, daysOnMarket: 10, distanceMiles: 0.3, saleDate: "2026-01-01", included };
}

describe("calculateCompImpliedRange", () => {
  it("scales the lowest and highest included $/sq ft to the subject size", () => {
    // $/sqft: 200, 250, (300 excluded)
    const r = calculateCompImpliedRange([comp("a", 200000, 1000), comp("b", 500000, 2000), comp("c", 300000, 1000, false)], 1500);
    expect(r).toEqual({ low: 300000, high: 375000, count: 2 });
  });

  it("returns null with no included similar homes or no subject size", () => {
    expect(calculateCompImpliedRange([comp("a", 1, 1, false)], 1500)).toBeNull();
    expect(calculateCompImpliedRange([comp("a", 200000, 1000)], 0)).toBeNull();
  });

  it("ignores similar homes with no usable square footage", () => {
    expect(calculateCompImpliedRange([comp("a", 200000, 0), comp("b", 250000, 1000)], 1000)).toEqual({ low: 250000, high: 250000, count: 1 });
  });
});

describe("buildValuationSpectrum", () => {
  it("places every marker on a padded shared scale", () => {
    const s = buildValuationSpectrum({
      askingPrice: 400000, estimatedValue: 440000, rangeLow: 380000, rangeHigh: 500000, compLow: 390000, compHigh: 470000,
    });
    // span 380k-500k = 120k, padded 6% each side -> 372.8k to 507.2k
    expect(s.domainMin).toBeCloseTo(372800, 6);
    expect(s.domainMax).toBeCloseTo(507200, 6);
    expect(s.askingPct).toBeCloseTo(((400000 - 372800) / 134400) * 100, 6);
    expect(s.estimatePct).not.toBeNull();
    expect(s.deltaAmount).toBe(40000);
    expect(s.deltaPercent).toBeCloseTo(10, 6);
  });

  it("leaves optional markers null when their data is missing", () => {
    const s = buildValuationSpectrum({ askingPrice: 400000, estimatedValue: null, rangeLow: null, rangeHigh: null, compLow: null, compHigh: null });
    expect(s.estimatePct).toBeNull();
    expect(s.rangeLowPct).toBeNull();
    expect(s.compLowPct).toBeNull();
    expect(s.deltaAmount).toBeNull();
    expect(s.askingPct).toBeCloseTo(50, 6);
  });

  it("reports downside as a negative delta", () => {
    const s = buildValuationSpectrum({ askingPrice: 500000, estimatedValue: 450000, rangeLow: null, rangeHigh: null, compLow: null, compHigh: null });
    expect(s.deltaAmount).toBe(-50000);
    expect(s.deltaPercent).toBeCloseTo(-10, 6);
  });
});

const BASE_INPUT: AssessmentInput = {
  askingPrice: 400000,
  estimatedValue: 400000,
  valuationConfidence: 0.9,
  isSampleData: false,
  monthlyCashFlow: 0,
  cashOnCashPercent: 2,
  grossYieldPercent: 6.5,
  dscr: 1.3,
};

describe("calculateInvestmentAssessment", () => {
  it("scores each factor linearly and totals out of 100", () => {
    const a = calculateInvestmentAssessment(BASE_INPUT);
    // valuation: delta 0 -> 35 * 15/30 = 17.5; cash: 35 * 8/16 = 17.5; yield: 30 * 3.5/7 = 15 -> 50
    expect(a.factors.map((f) => f.points)).toEqual([17.5, 17.5, 15]);
    expect(a.score).toBe(50);
    expect(a.rating).toBe("hold");
    expect(a.reliability).toBe("high");
  });

  it("rates a discounted, cash-flowing, high-yield property as buy", () => {
    const a = calculateInvestmentAssessment({ ...BASE_INPUT, estimatedValue: 460000, cashOnCashPercent: 9, grossYieldPercent: 9, monthlyCashFlow: 400 });
    expect(a.rating).toBe("buy");
    expect(a.positives.length).toBeGreaterThanOrEqual(3);
  });

  it("rates an overpriced, cash-negative property as avoid and lists the risks", () => {
    const a = calculateInvestmentAssessment({ ...BASE_INPUT, estimatedValue: 340000, cashOnCashPercent: -5, grossYieldPercent: 4, monthlyCashFlow: -600, dscr: 0.8 });
    expect(a.rating).toBe("avoid");
    expect(a.risks.length).toBeGreaterThanOrEqual(3);
  });

  it("excludes the valuation factor and rescales when no estimate exists", () => {
    const a = calculateInvestmentAssessment({ ...BASE_INPUT, estimatedValue: null, valuationConfidence: null });
    expect(a.factors[0].points).toBeNull();
    // (17.5 + 15) / 65 * 100 = 50
    expect(a.score).toBe(50);
    expect(a.reliability).toBe("low");
  });

  it("caps a buy at hold when valuation reliability is low", () => {
    const a = calculateInvestmentAssessment({
      ...BASE_INPUT, estimatedValue: 460000, valuationConfidence: 0.3, cashOnCashPercent: 9, grossYieldPercent: 9, monthlyCashFlow: 400,
    });
    expect(a.rating).toBe("hold");
    expect(a.isCapped).toBe(true);
  });

  it("marks sample data as such regardless of confidence", () => {
    const a = calculateInvestmentAssessment({ ...BASE_INPUT, isSampleData: true });
    expect(a.reliability).toBe("sample");
    expect(a.risks.some((r) => r.toLowerCase().includes("sample"))).toBe(true);
  });

  it("factor maxima add up to 100", () => {
    expect(ASSESSMENT_MAX_POINTS.valuation + ASSESSMENT_MAX_POINTS.cashFlow + ASSESSMENT_MAX_POINTS.yield).toBe(100);
  });
});

describe("operating analysis", () => {
  it("includes empty months and management in NOI and reports return without a loan on price", () => {
    const m = calculateYieldMetrics({ ...CASH_PURCHASE, vacancyPercent: 5, managementPercent: 10 });
    // collected 34,200; management 3,420; opex 10,400 -> NOI 20,380
    expect(m.vacancyLossAnnual).toBeCloseTo(1800, 6);
    expect(m.managementAnnual).toBeCloseTo(3420, 6);
    expect(m.effectiveGrossIncome).toBeCloseTo(34200, 6);
    expect(m.noiAnnual).toBeCloseTo(20380, 6);
    expect(m.capRatePercent).toBeCloseTo(5.095, 6);
    expect(m.grossYieldPercent).toBeCloseTo(9, 6);
  });

  it("measures return after costs against the total cost of acquisition when given", () => {
    const m = calculateYieldMetrics(CASH_PURCHASE, 512000);
    expect(m.capRatePercent).toBeCloseTo(6.4, 6);
    expect(m.netYieldPercent).toBeCloseTo(5, 6);
  });

  it("finds the occupancy at which rent covers costs and the mortgage", () => {
    // fixed costs 10,400/yr, no debt, 10% management: o = 10,400 / (36,000 * 0.9)
    const m = calculateYieldMetrics({ ...CASH_PURCHASE, managementPercent: 10 });
    expect(m.breakEvenOccupancyPercent).toBeCloseTo((10400 / 32400) * 100, 6);
  });

  it("has no rented time needed to cover costs without rent", () => {
    expect(calculateYieldMetrics({ ...CASH_PURCHASE, monthlyRentalEstimate: 0 }).breakEvenOccupancyPercent).toBeNull();
  });

  it("totals the capital required to buy", () => {
    const c = calculateAcquisitionCosts({ purchasePrice: 400000, downPaymentPercent: 25, closingCostPercent: 3, renovationBudget: 20000 });
    expect(c.downPayment).toBe(100000);
    expect(c.closingCosts).toBe(12000);
    expect(c.loanAmount).toBe(300000);
    expect(c.totalCapitalRequired).toBe(132000);
    expect(c.totalAcquisitionCost).toBe(432000);
  });
});

const WEAK_INPUT: AssessmentInput = {
  ...BASE_INPUT,
  estimatedValue: 340000,
  cashOnCashPercent: -5,
  grossYieldPercent: 4,
  monthlyCashFlow: -600,
  dscr: 0.8,
};

describe("assessment findings", () => {
  it("carries the same findings as the positives and risks lists, in the same order", () => {
    const a = calculateInvestmentAssessment({ ...WEAK_INPUT, grossYieldPercent: 8 });

    expect(a.findings.filter((f) => f.direction === "for").map((f) => f.text)).toEqual(a.positives);
    expect(a.findings.filter((f) => f.direction === "against").map((f) => f.text)).toEqual(a.risks);
    expect(a.findings.length).toBe(a.positives.length + a.risks.length);
  });
});

describe("cash-flow factor with no cash invested", () => {
  const pointsFor = (monthlyCashFlow: number) =>
    calculateInvestmentAssessment({ ...BASE_INPUT, cashOnCashPercent: null, monthlyCashFlow }).factors.find((f) => f.key === "cash_flow");

  it("scores on whether rent covers the costs instead of dropping out", () => {
    expect(pointsFor(-1180)?.points).toBe(0);
    expect(pointsFor(250)?.points).toBe(35);
    expect(pointsFor(-1180)?.measure).toBe("No cash invested, −$1,180/mo");
  });
});

describe("rankAssessmentReasons", () => {
  it("orders factors by points won or lost against a neutral half score", () => {
    // valuation: delta +15% -> 35 of 35 (17.5 from neutral); cash: 2% -> 17.5 of 35 (0); yield: 4% -> 4.3 of 30 (10.7)
    const a = calculateInvestmentAssessment({ ...BASE_INPUT, estimatedValue: 460000, grossYieldPercent: 4 });

    const reasons = rankAssessmentReasons(a);

    expect(reasons.map((r) => r.factorKey)).toEqual(["valuation", "yield", "cash_flow"]);
    expect(reasons[0].weight).toBeCloseTo(17.5, 6);
    expect(reasons[1].weight).toBeCloseTo(10.7, 6);
    expect(reasons[2].weight).toBe(0);
  });

  it("marks a factor on or above half its points as for, and below as against", () => {
    const a = calculateInvestmentAssessment({ ...BASE_INPUT, estimatedValue: 460000, grossYieldPercent: 4 });

    const by = Object.fromEntries(rankAssessmentReasons(a).map((r) => [r.factorKey, r.direction]));

    expect(by).toEqual({ valuation: "for", cash_flow: "for", yield: "against" });
  });

  it("builds the text from the factor's own label, effect and measure", () => {
    const a = calculateInvestmentAssessment(BASE_INPUT);

    const cash = rankAssessmentReasons(a).find((r) => r.factorKey === "cash_flow");

    expect(cash?.text).toBe("Yearly return on your cash lifts the score: 2.0% a year.");
  });

  it("keeps factor order when two factors are equally strong", () => {
    // all three exactly neutral
    const reasons = rankAssessmentReasons(calculateInvestmentAssessment(BASE_INPUT));

    expect(reasons.map((r) => r.factorKey)).toEqual(["valuation", "cash_flow", "yield"]);
  });

  it("leaves out a factor that had no data", () => {
    const a = calculateInvestmentAssessment({ ...BASE_INPUT, estimatedValue: null, valuationConfidence: null });

    expect(rankAssessmentReasons(a).map((r) => r.factorKey)).toEqual(["cash_flow", "yield"]);
  });

  it("does not change the assessment it reads", () => {
    const a = calculateInvestmentAssessment(WEAK_INPUT);
    const before = JSON.stringify(a);

    rankAssessmentReasons(a);
    selectMainRisks(a);

    expect(JSON.stringify(a)).toBe(before);
  });
});

describe("selectStrongestReasons", () => {
  it("returns at most three reasons by default", () => {
    const a = calculateInvestmentAssessment(WEAK_INPUT);

    expect(selectStrongestReasons(a)).toEqual(rankAssessmentReasons(a).slice(0, 3));
  });

  it("returns fewer than three when a factor could not be scored", () => {
    const a = calculateInvestmentAssessment({ ...BASE_INPUT, estimatedValue: null, valuationConfidence: null });

    expect(selectStrongestReasons(a)).toHaveLength(2);
  });

  it("honours a smaller limit and treats a negative one as none", () => {
    const a = calculateInvestmentAssessment(WEAK_INPUT);

    expect(selectStrongestReasons(a, 1)).toEqual([rankAssessmentReasons(a)[0]]);
    expect(selectStrongestReasons(a, -2)).toEqual([]);
  });
});

describe("selectMainRisks", () => {
  it("puts doubt about the data first, then cash flow, debt cover, price and yield", () => {
    const a = calculateInvestmentAssessment({ ...WEAK_INPUT, isSampleData: true });

    const all = selectMainRisks(a, 10);

    expect(all.map((r) => r.key)).toEqual(["reliability", "cash_flow", "debt_cover", "value_gap", "yield"]);
    expect(all.map((r) => r.text).sort()).toEqual([...a.risks].sort());
  });

  it("limits the list to three by default while the full list stays on the assessment", () => {
    const a = calculateInvestmentAssessment({ ...WEAK_INPUT, isSampleData: true });

    expect(selectMainRisks(a).map((r) => r.key)).toEqual(["reliability", "cash_flow", "debt_cover"]);
    expect(a.risks).toHaveLength(5);
  });

  it("is empty when nothing counts against the property", () => {
    const a = calculateInvestmentAssessment({ ...BASE_INPUT, estimatedValue: 460000, cashOnCashPercent: 9, grossYieldPercent: 9, monthlyCashFlow: 400 });

    expect(selectMainRisks(a)).toEqual([]);
  });
});

describe("roundEstimate", () => {
  it("rounds a typical home value to the nearest $1,000", () => {
    expect(roundEstimate(432215)).toBe(432000);
    expect(roundEstimate(432500)).toBe(433000);
  });

  it("rounds small amounts to the nearest $100 and seven-figure ones to the nearest $5,000", () => {
    expect(roundEstimate(2449)).toBe(2400);
    expect(roundEstimate(1237400)).toBe(1235000);
  });

  it("changes step exactly at the documented boundaries", () => {
    expect(estimateRoundingStep(9999)).toBe(100);
    expect(estimateRoundingStep(10000)).toBe(1000);
    expect(estimateRoundingStep(999999)).toBe(1000);
    expect(estimateRoundingStep(1000000)).toBe(5000);
  });

  it("rounds the size of a negative amount and keeps its sign", () => {
    expect(roundEstimate(-7215)).toBe(-7200);
    expect(roundEstimate(-432215)).toBe(-432000);
  });

  it("returns a plain zero, never minus zero, for amounts that round away", () => {
    expect(Object.is(roundEstimate(-40), 0)).toBe(true);
    expect(roundEstimate(0)).toBe(0);
  });

  it("passes through a value that is not a finite number", () => {
    expect(roundEstimate(Number.NaN)).toBeNaN();
    expect(roundEstimate(Number.POSITIVE_INFINITY)).toBe(Number.POSITIVE_INFINITY);
  });
});

describe("sample data caps a buy at hold", () => {
  const WOULD_BE_BUY: AssessmentInput = { ...BASE_INPUT, estimatedValue: 460000, cashOnCashPercent: 9, grossYieldPercent: 9, monthlyCashFlow: 400 };

  it("reports a would-be buy on sample data as hold, capped, with the sample reason and the same score", () => {
    const real = calculateInvestmentAssessment(WOULD_BE_BUY);

    const sample = calculateInvestmentAssessment({ ...WOULD_BE_BUY, isSampleData: true });

    expect(real.rating).toBe("buy");
    expect(sample.rating).toBe("hold");
    expect(sample.isCapped).toBe(true);
    expect(sample.capReason).toBe(ASSESSMENT_CAP_REASON.sample);
    expect(sample.capReason).toContain("example figures");
    expect(sample.score).toBe(real.score);
    expect(sample.factors).toEqual(real.factors);
  });

  it("leaves a hold on sample data as it is, not capped", () => {
    const sample = calculateInvestmentAssessment({ ...BASE_INPUT, isSampleData: true });

    expect(sample.rating).toBe("hold");
    expect(sample.isCapped).toBe(false);
    expect(sample.capReason).toBeNull();
  });

  it("leaves an avoid on sample data as it is, not capped", () => {
    const sample = calculateInvestmentAssessment({ ...WEAK_INPUT, isSampleData: true });

    expect(sample.rating).toBe("avoid");
    expect(sample.isCapped).toBe(false);
    expect(sample.capReason).toBeNull();
  });

  it("leaves real data unchanged: a buy stays a buy and is not capped", () => {
    const real = calculateInvestmentAssessment(WOULD_BE_BUY);

    expect(real.rating).toBe("buy");
    expect(real.isCapped).toBe(false);
    expect(real.capReason).toBeNull();
  });

  it("gives the thin-valuation reason, not the sample one, when real data has low confidence", () => {
    const thin = calculateInvestmentAssessment({ ...WOULD_BE_BUY, valuationConfidence: 0.3 });

    expect(thin.rating).toBe("hold");
    expect(thin.isCapped).toBe(true);
    expect(thin.capReason).toBe(ASSESSMENT_CAP_REASON.low);
  });
});
