import { describe, expect, it } from "vitest";
import {
  MAX_YEARS,
  decideAll,
  decideRefinance,
  decideRenovateVsSell,
  decideRentVsBuy,
  decideSellVsRent,
  marketCase,
  refinanceBreakEvenMonths,
  refinanceInputsFrom,
  refinanceInputsWith,
  renovateVsSellInputsFrom,
  renovationBreakEvenValueAdded,
  rentVsBuyBreakEvenYear,
  sellVsRentBreakEvenRent,
  type DecisionReady,
  type DecisionReport,
  type RefinanceInputs,
  type RenovateVsSellInputs,
} from "./decisions";
import { DEFAULT_ASSUMPTIONS, calculateRentVsBuy, calculateSellVsRent, toCapitalInputs, type PropertyAssumptions } from "./premiumTypes";

const BASE: PropertyAssumptions = { ...DEFAULT_ASSUMPTIONS };

function ready(report: DecisionReport): DecisionReady {
  if (report.status !== "ok") throw new Error(`expected a result, got missing: ${report.missing.join(", ")}`);
  return report;
}

/** Rules every finished decision must keep, whatever the inputs. */
function expectConsistent(report: DecisionReady) {
  const [a, b] = report.options;
  expect([a.key, b.key]).toContain(report.recommendedKey);
  const winner = a.key === report.recommendedKey ? a : b;
  const loser = a.key === report.recommendedKey ? b : a;
  expect(winner.endPosition).toBeGreaterThanOrEqual(loser.endPosition);
  expect(report.advantage).toBe(Math.round(winner.endPosition - loser.endPosition));
  expect(report.advantage).toBeGreaterThanOrEqual(0);
  expect(report.scenarios.map((s) => s.case)).toEqual(["conservative", "expected", "optimistic"]);
  const expected = report.scenarios[1];
  expect(expected.recommendedKey).toBe(report.recommendedKey);
  expect(expected.advantage).toBe(report.advantage);
  expect(report.series.points.length).toBeGreaterThan(1);
  expect(report.assumptions.length).toBeGreaterThan(0);
  for (const text of [report.explanation, report.breakEven.sentence, ...report.assumptions, ...report.risks]) {
    expect(text).not.toMatch(/NaN|undefined|Infinity/);
  }
  for (const option of report.options) {
    for (const value of [option.initialCapital, option.totalCost, option.monthlyCashFlow, option.endPosition]) expect(Number.isFinite(value)).toBe(true);
  }
}

describe("rent vs buy", () => {
  it("agrees exactly with the verdict every other view shows", () => {
    for (const a of [BASE, { ...BASE, holdingYears: 2 }, { ...BASE, monthlyRent: 1200 }, { ...BASE, closingCostPercent: 3 }]) {
      const report = ready(decideRentVsBuy(a));
      expectConsistent(report);
      const legacy = calculateRentVsBuy(toCapitalInputs(a));
      expect(report.advantage).toBe(Math.abs(legacy.netAdvantage));
      expect(report.recommendedKey).toBe(legacy.recommendedAction === "Buy" ? "buy" : "rent");
    }
  });

  it("needs the down payment plus closing costs up front, and nothing to keep renting", () => {
    const [rent, buy] = ready(decideRentVsBuy({ ...BASE, closingCostPercent: 3 })).options;
    expect(rent.initialCapital).toBe(0);
    expect(buy.initialCapital).toBeCloseTo(425000 * 0.2 + 425000 * 0.03, 6);
    expect(rent.monthlyCashFlow).toBe(-2400);
    expect(rent.totalCost).toBe(2400 * 12 * 7);
  });

  it("closing costs make buying exactly that much worse", () => {
    const without = ready(decideRentVsBuy(BASE)).options[1].endPosition;
    const withCosts = ready(decideRentVsBuy({ ...BASE, closingCostPercent: 2 })).options[1].endPosition;
    expect(without - withCosts).toBeCloseTo(8500, 6);
  });

  it("the break-even year is the first year buying is ahead", () => {
    const year = rentVsBuyBreakEvenYear(BASE);
    expect(year).not.toBeNull();
    const at = ready(decideRentVsBuy({ ...BASE, holdingYears: year as number }));
    expect(at.recommendedKey).toBe("buy");
    if ((year as number) > 1) {
      expect(ready(decideRentVsBuy({ ...BASE, holdingYears: (year as number) - 1 })).recommendedKey).toBe("rent");
    }
    const report = ready(decideRentVsBuy(BASE));
    const crossing = report.series.points.find((p) => p.b > p.a);
    expect(crossing?.x).toBe(year);
  });

  it("says so when buying never pulls ahead", () => {
    const hopeless = { ...BASE, monthlyRent: 300, annualAppreciationPercent: 0 };
    expect(rentVsBuyBreakEvenYear(hopeless)).toBeNull();
    const report = ready(decideRentVsBuy(hopeless));
    expect(report.recommendedKey).toBe("rent");
    expect(report.breakEven.value).toBeNull();
    expect(report.breakEven.sentence).toContain(`${MAX_YEARS} years`);
  });

  it("the series covers at least ten years and the year held", () => {
    expect(ready(decideRentVsBuy(BASE)).series.points).toHaveLength(10);
    expect(ready(decideRentVsBuy({ ...BASE, holdingYears: 15 })).series.points).toHaveLength(15);
  });

  it("warns when the answer depends on prices rising", () => {
    const year = rentVsBuyBreakEvenYear(BASE) as number;
    const report = ready(decideRentVsBuy({ ...BASE, holdingYears: Math.max(year, 3) }));
    const flat = ready(decideRentVsBuy({ ...BASE, holdingYears: Math.max(year, 3), annualAppreciationPercent: 0 }));
    expect(report.risks.some((r) => r.includes("depends on prices rising"))).toBe(flat.recommendedKey !== report.recommendedKey);
  });

  it("warns that no closing costs are counted, until some are", () => {
    const uncounted = (report: DecisionReport) => ready(report).risks.filter((r) => r.startsWith("No closing costs are counted."));
    expect(uncounted(decideRentVsBuy({ ...BASE, holdingYears: 3 }))).toHaveLength(1);
    expect(uncounted(decideRentVsBuy({ ...BASE, holdingYears: 3, closingCostPercent: 3 }))).toHaveLength(0);
  });

  it("refuses to guess without a value, a rent or a period", () => {
    const report = decideRentVsBuy({ ...BASE, homeValue: 0, monthlyRent: 0 });
    expect(report.status).toBe("insufficient_data");
    if (report.status === "insufficient_data") expect(report.missing).toEqual(["The home's value", "The monthly rent"]);
    expect(decideRentVsBuy({ ...BASE, holdingYears: 0 }).status).toBe("insufficient_data");
    expect(decideRentVsBuy({ ...BASE, homeValue: Number.NaN }).status).toBe("insufficient_data");
  });
});

describe("sell vs rent out", () => {
  it("agrees exactly with the verdict every other view shows", () => {
    for (const a of [BASE, { ...BASE, monthlyRent: 900 }, { ...BASE, vacancyPercent: 8, managementPercent: 10 }, { ...BASE, downPaymentPercent: 0, sellingCostPercent: 10 }]) {
      const report = ready(decideSellVsRent(a));
      expectConsistent(report);
      const legacy = calculateSellVsRent(toCapitalInputs(a));
      expect(report.advantage).toBe(Math.abs(legacy.netAdvantage));
      expect(report.recommendedKey).toBe(legacy.recommendedAction === "Rent it out" ? "rent_out" : "sell");
    }
  });

  it("the break-even rent is where the answer flips", () => {
    const a = { ...BASE, annualAppreciationPercent: 1 };
    const rent = sellVsRentBreakEvenRent(a);
    expect(rent).not.toBeNull();
    expect(ready(decideSellVsRent({ ...a, monthlyRent: (rent as number) + 1 })).recommendedKey).toBe("rent_out");
    expect(ready(decideSellVsRent({ ...a, monthlyRent: (rent as number) - 2 })).recommendedKey).toBe("sell");
  });

  it("reports the landlord's monthly cash flow after empty months and management", () => {
    const a = { ...BASE, vacancyPercent: 5, managementPercent: 10 };
    const inputs = toCapitalInputs(a);
    const [, rentOut] = ready(decideSellVsRent(a)).options;
    expect(rentOut.monthlyCashFlow).toBeCloseTo(2400 * 0.95 * 0.9 - inputs.monthlyOwnCost, 6);
  });

  it("warns about paying out of pocket and about a sale that leaves a debt", () => {
    const report = ready(decideSellVsRent({ ...BASE, monthlyRent: 1000 }));
    expect(report.risks.some((r) => r.includes("out of pocket"))).toBe(true);
    const underwater = ready(decideSellVsRent({ ...BASE, downPaymentPercent: 0, sellingCostPercent: 10 }));
    expect(underwater.options[0].endPosition).toBeLessThan(0);
    expect(underwater.risks.some((r) => r.includes("would not clear the loan"))).toBe(true);
  });

  it("the conservative case is never better for renting out than the optimistic one", () => {
    const gap = (a: PropertyAssumptions) => {
      const [sell, rentOut] = ready(decideSellVsRent(a)).options;
      return rentOut.endPosition - sell.endPosition;
    };
    expect(gap(marketCase(BASE, "conservative"))).toBeLessThan(gap(BASE));
    expect(gap(BASE)).toBeLessThan(gap(marketCase(BASE, "optimistic")));
    expect(marketCase(BASE, "expected")).toBe(BASE);
  });
});

describe("renovate vs sell as-is", () => {
  const INPUTS: RenovateVsSellInputs = {
    homeValue: 400000, loanBalance: 200000, sellingCostPercent: 6, renovationCost: 50000, valueAdded: 80000, monthsOfWork: 3, monthlyCarryingCost: 2000,
  };

  it("works a hand-checked example", () => {
    const report = ready(decideRenovateVsSell(INPUTS));
    expectConsistent(report);
    const [asIs, renovate] = report.options;
    expect(asIs.endPosition).toBeCloseTo(176000, 6); // 400,000 - 24,000 - 200,000
    expect(renovate.endPosition).toBeCloseTo(195200, 6); // 480,000 - 28,800 - 200,000 - 50,000 - 6,000
    expect(report.recommendedKey).toBe("renovate");
    expect(report.advantage).toBe(19200);
    expect(renovate.initialCapital).toBe(50000);
    expect(renovate.totalCost).toBeCloseTo(50000 + 6000 + 28800, 6);
    expect(report.explanation).toContain("38.4%");
    expect(report.horizon).toBe("after 3 months of work");
  });

  it("the break-even value added is where the answer flips", () => {
    const needed = renovationBreakEvenValueAdded(INPUTS);
    expect(needed).toBe(59575); // (50,000 + 6,000) / 0.94, rounded up
    expect(ready(decideRenovateVsSell({ ...INPUTS, valueAdded: 59575 })).recommendedKey).toBe("renovate");
    expect(ready(decideRenovateVsSell({ ...INPUTS, valueAdded: 59570 })).recommendedKey).toBe("sell_as_is");
  });

  it("recommends selling as-is when the work does not pay, and explains why", () => {
    const report = ready(decideRenovateVsSell({ ...INPUTS, valueAdded: 30000 }));
    expectConsistent(report);
    expect(report.recommendedKey).toBe("sell_as_is");
    expect(report.explanation).toContain("$30,000");
  });

  it("flags a result that only holds if nothing goes wrong", () => {
    const fragile = ready(decideRenovateVsSell({ ...INPUTS, valueAdded: 65000 }));
    expect(fragile.recommendedKey).toBe("renovate");
    expect(fragile.scenarios[0].recommendedKey).toBe("sell_as_is");
    expect(fragile.risks.some((r) => r.includes("selling as-is would have been"))).toBe(true);
  });

  it("always says the value added is an estimate photos cannot confirm", () => {
    expect(ready(decideRenovateVsSell(INPUTS)).risks[0]).toContain("cannot show hidden problems");
  });

  it("the series crosses at the break-even value", () => {
    const report = ready(decideRenovateVsSell(INPUTS));
    expect(report.series.unit).toBe("dollars");
    expect(report.series.points[0].x).toBe(0);
    for (const point of report.series.points) expect(point.b > point.a).toBe(point.x >= 59575);
  });

  it("refuses to guess without a cost or a value", () => {
    const report = decideRenovateVsSell({ ...INPUTS, renovationCost: 0, homeValue: 0 });
    expect(report.status).toBe("insufficient_data");
    if (report.status === "insufficient_data") expect(report.missing).toEqual(["The home's value as it is", "The renovation cost"]);
    expect(decideRenovateVsSell({ ...INPUTS, valueAdded: -1 }).status).toBe("insufficient_data");
  });

  it("starts from the published national figures for a project", () => {
    const inputs = renovateVsSellInputsFrom(BASE, "bathroom");
    expect(inputs.renovationCost).toBe(25251);
    expect(inputs.valueAdded).toBe(Math.round(25251 * 0.737));
    expect(inputs.homeValue).toBe(425000);
    expect(inputs.loanBalance).toBe(340000);
    expectConsistent(ready(decideRenovateVsSell(inputs)));
  });
});

describe("refinance vs current mortgage", () => {
  const INPUTS: RefinanceInputs = {
    balance: 300000, currentRatePercent: 7, remainingYears: 25, newRatePercent: 6, newTermYears: 30, closingCosts: 6000, rollCostsIntoLoan: false, yearsPlanned: 7,
  };

  it("works a hand-checked example", () => {
    const report = ready(decideRefinance(INPUTS));
    expectConsistent(report);
    const [keep, refinance] = report.options;
    expect(keep.monthlyCashFlow).toBeCloseTo(-2120.34, 1); // $300,000 at 7% over 25 years
    expect(refinance.monthlyCashFlow).toBeCloseTo(-1798.65, 1); // $300,000 at 6% over 30 years
    expect(refinance.initialCapital).toBe(6000);
    expect(refinanceBreakEvenMonths(INPUTS)).toBe(19); // 6,000 / 321.69
    expect(report.breakEven.value).toBe(19);
    expect(report.recommendedKey).toBe("refinance");
  });

  it("position is everything paid plus what is still owed", () => {
    const [keep] = ready(decideRefinance({ ...INPUTS, yearsPlanned: 25 })).options;
    expect(keep.endPosition).toBeCloseTo(-2120.34 * 12 * 25, -2); // loan fully repaid, nothing owed
    const [, refi] = ready(decideRefinance({ ...INPUTS, yearsPlanned: 30 })).options;
    expect(refi.endPosition).toBeCloseTo(-6000 - 1798.65 * 12 * 30, -2);
  });

  it("the same rate and term with fees is never worth it", () => {
    const report = ready(decideRefinance({ ...INPUTS, newRatePercent: 7, newTermYears: 25 }));
    expect(report.recommendedKey).toBe("keep");
    expect(report.advantage).toBe(6000);
    expect(report.breakEven.value).toBeNull();
  });

  it("selling early can flip the answer, and the scenarios show it", () => {
    const report = ready(decideRefinance({ ...INPUTS, closingCosts: 12000, yearsPlanned: 2 }));
    expectConsistent(report);
    expect(report.scenarios[0].description).toContain("1 year");
    expect(report.scenarios[0].recommendedKey).toBe("keep");
    expect(report.risks.some((r) => r.includes("fees are not recovered"))).toBe(true);
  });

  it("rolling the fees into the loan needs no cash but raises the payment", () => {
    const cash = ready(decideRefinance(INPUTS)).options[1];
    const rolled = ready(decideRefinance({ ...INPUTS, rollCostsIntoLoan: true })).options[1];
    expect(rolled.initialCapital).toBe(0);
    expect(rolled.monthlyCashFlow).toBeLessThan(cash.monthlyCashFlow);
    expect(rolled.endPosition).toBeLessThan(cash.endPosition);
  });

  it("warns when a lower payment costs more interest over the whole loan", () => {
    const report = ready(decideRefinance({ ...INPUTS, remainingYears: 12, newRatePercent: 6.5 }));
    expect(report.risks.some((r) => r.includes("more interest in total"))).toBe(true);
  });

  it("handles a 0% rate without dividing by zero", () => {
    expectConsistent(ready(decideRefinance({ ...INPUTS, newRatePercent: 0 })));
  });

  it("refuses to guess without the loan figures", () => {
    const report = decideRefinance({ ...INPUTS, balance: 0, remainingYears: 0 });
    expect(report.status).toBe("insufficient_data");
    if (report.status === "insufficient_data") expect(report.missing).toHaveLength(2);
  });

  it("starts from the shared mortgage and shows no saving until a real new rate is entered", () => {
    const start = refinanceInputsFrom(BASE);
    expect(start).toMatchObject({ balance: 340000, currentRatePercent: 6.5, newRatePercent: 6.5, closingCosts: 6800, yearsPlanned: 7 });
    expect(ready(decideRefinance(start)).recommendedKey).toBe("keep");
    expect(refinanceInputsFrom(BASE, 5.9).newRatePercent).toBe(5.9);
    expect(refinanceInputsFrom(BASE, null).newRatePercent).toBe(6.5);
  });
});

describe("decideAll", () => {
  it("speaks of the figures without saying whose they are, or sending the reader elsewhere for them", () => {
    const all = decideAll(BASE, renovateVsSellInputsFrom(BASE, "kitchen_minor"), refinanceInputsFrom(BASE)).map(ready);
    for (const { scenarios, risks, assumptions, breakEven } of all) {
      for (const text of [...scenarios.map(({ description }) => description), ...risks, ...assumptions, breakEven.sentence]) {
        expect(text).not.toMatch(/your own figures|you entered|under Investment/i);
      }
    }
  });

  it("returns the four decisions in order, each consistent", () => {
    const reports = decideAll(BASE, renovateVsSellInputsFrom(BASE, "kitchen_minor"), refinanceInputsFrom(BASE, 5.75));
    expect(reports.map((r) => r.id)).toEqual(["rent_vs_buy", "sell_vs_rent", "renovate_vs_sell", "refinance"]);
    for (const report of reports) expectConsistent(ready(report));
  });
});

describe("refinance figures the reader has only started to type", () => {
  const start = refinanceInputsFrom(BASE);

  it("never favors refinancing before a lender's rate is typed", () => {
    for (const currentRatePercent of [3, 5, 6.5, 7.5, 9]) {
      const inputs = refinanceInputsWith(start, { currentRatePercent });
      expect(inputs.newRatePercent).toBe(currentRatePercent);
      expect(ready(decideRefinance(inputs)).recommendedKey).toBe("keep");
    }
  });

  it("starts the fees at the same share of the balance that was typed", () => {
    expect(refinanceInputsWith(start, { balance: 120_000 }).closingCosts).toBe(2_400);
  });

  it("keeps what the reader did type", () => {
    const inputs = refinanceInputsWith(start, { currentRatePercent: 7.5, newRatePercent: 6, balance: 120_000, closingCosts: 3_000 });
    expect(inputs).toMatchObject({ currentRatePercent: 7.5, newRatePercent: 6, balance: 120_000, closingCosts: 3_000 });
  });
});
