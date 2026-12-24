import { describe, expect, test } from "vitest";
import { appreciationForSalePrice, breakEvenSalePrice, followSalePrice, isWithinSliderRange, salePriceLimits, salePriceSlider, sliderRange } from "./salePrice";
import { calculateInvestmentScenario, type InvestmentScenarioInputs } from "./premiumTypes";

const DEAL: InvestmentScenarioInputs = {
  purchasePrice: 350000,
  renovationBudget: 15000,
  interestRatePercent: 6,
  loanTermYears: 30,
  downPaymentPercent: 20,
  monthlyRent: 2400,
  annualHoa: 0,
  annualInsurance: 1400,
  annualMaintenancePercent: 1,
  annualPropertyTaxPercent: 1.1,
  sellingCostPercent: 7,
  holdingYears: 7,
  annualAppreciationPercent: 4,
};
const RATE_LIMITS = { min: -20, max: 20 };

/** Net profit when the home is sold at exactly the break-even price. */
function profitAtBreakEven(inputs: InvestmentScenarioInputs): number {
  const price = breakEvenSalePrice(calculateInvestmentScenario(inputs), inputs.sellingCostPercent)!;
  const rate = appreciationForSalePrice(inputs.purchasePrice, price, inputs.holdingYears)!;
  return calculateInvestmentScenario({ ...inputs, annualAppreciationPercent: rate }).netProfit;
}

describe("appreciationForSalePrice", () => {
  test.each([[500000, 7], [300000, 7], [350000, 1], [900000, 25]])("gives the scenario a sale at $%i after %i years", (salePrice, holdingYears) => {
    const rate = appreciationForSalePrice(DEAL.purchasePrice, salePrice, holdingYears)!;
    const output = calculateInvestmentScenario({ ...DEAL, holdingYears, annualAppreciationPercent: rate });
    expect(output.projectedValueAtExit).toBeCloseTo(salePrice, 4);
  });

  test("is zero when the home sells for what it cost", () => {
    expect(appreciationForSalePrice(350000, 350000, 7)).toBe(0);
  });

  test.each([[0, 500000, 7], [350000, 0, 7], [350000, 500000, 0], [-1, 500000, 7], [350000, -1, 7], [Number.NaN, 500000, 7], [350000, Infinity, 7], [350000, 500000, Number.NaN]])(
    "is null for unusable inputs (%d, %d, %d)",
    (price, sale, years) => {
      expect(appreciationForSalePrice(price, sale, years)).toBeNull();
    },
  );
});

describe("breakEvenSalePrice", () => {
  test("a sale at that price leaves a net profit within a dollar of zero", () => {
    expect(Math.abs(profitAtBreakEven(DEAL))).toBeLessThan(1);
  });

  test("holds with no loan", () => {
    expect(Math.abs(profitAtBreakEven({ ...DEAL, downPaymentPercent: 100 }))).toBeLessThan(1);
  });

  test("holds with negative cash flow, and the price needed is higher", () => {
    const losing = { ...DEAL, monthlyRent: 1200 };
    expect(calculateInvestmentScenario(losing).cumulativeCashFlow).toBeLessThan(0);
    expect(Math.abs(profitAtBreakEven(losing))).toBeLessThan(1);
    expect(breakEvenSalePrice(calculateInvestmentScenario(losing), 7)!).toBeGreaterThan(breakEvenSalePrice(calculateInvestmentScenario(DEAL), 7)!);
  });

  test("is zero, never negative, when rent alone has already returned everything", () => {
    expect(breakEvenSalePrice(calculateInvestmentScenario({ ...DEAL, monthlyRent: 20000 }), 7)).toBe(0);
  });

  test("does not depend on the home price growth entered", () => {
    const at = (rate: number) => breakEvenSalePrice(calculateInvestmentScenario({ ...DEAL, annualAppreciationPercent: rate }), 7);
    expect(at(-5)).toBe(at(9));
  });

  test("is null when selling costs take the whole price", () => {
    expect(breakEvenSalePrice(calculateInvestmentScenario(DEAL), 100)).toBeNull();
    expect(breakEvenSalePrice(calculateInvestmentScenario(DEAL), 130)).toBeNull();
    expect(breakEvenSalePrice(calculateInvestmentScenario(DEAL), Number.NaN)).toBeNull();
  });
});

describe("salePriceLimits", () => {
  test("both ends solve to a rate inside the limits", () => {
    const limits = salePriceLimits(350000, 7, RATE_LIMITS)!;
    expect(appreciationForSalePrice(350000, limits.min, 7)!).toBeGreaterThanOrEqual(-20);
    expect(appreciationForSalePrice(350000, limits.max, 7)!).toBeLessThanOrEqual(20);
  });

  test("is null without a price or a years you keep it", () => {
    expect(salePriceLimits(0, 7, RATE_LIMITS)).toBeNull();
    expect(salePriceLimits(350000, 0, RATE_LIMITS)).toBeNull();
  });
});

describe("salePriceSlider", () => {
  test.each([[350000, 7], [350000, 1], [9000, 3], [2500000, 40]])("spans round prices the model accepts for $%i over %i years", (price, years) => {
    const slider = salePriceSlider(price, years)!;
    const limits = salePriceLimits(price, years, RATE_LIMITS)!;
    expect(slider.min).toBeGreaterThanOrEqual(limits.min);
    expect(slider.max).toBeLessThanOrEqual(limits.max);
    expect(slider.max).toBeGreaterThan(slider.min);
    expect(slider.min % slider.step).toBe(0);
    expect(slider.min).toBeLessThan(price);
    expect(slider.max).toBeGreaterThan(price);
  });

  test("is null without a purchase price", () => {
    expect(salePriceSlider(0, 7)).toBeNull();
  });
});

describe("followSalePrice", () => {
  const rate = appreciationForSalePrice(350000, 500000, 7)!;
  const target = { salePrice: 500000, rate };
  const now = { purchasePrice: 350000, holdingYears: 7, appreciationPercent: rate };

  test("does nothing while the figures still agree, so an effect cannot loop", () => {
    expect(followSalePrice(target, now, RATE_LIMITS)).toEqual({ kind: "keep" });
  });

  test("solves again when the price or the years you keep it changes, then settles", () => {
    for (const change of [{ purchasePrice: 400000 }, { holdingYears: 10 }]) {
      const changed = { ...now, ...change };
      const step = followSalePrice(target, changed, RATE_LIMITS);
      if (step.kind !== "solve") throw new Error("expected a new rate");
      expect(step.target.salePrice).toBe(500000);
      expect(followSalePrice(step.target, { ...changed, appreciationPercent: step.target.rate }, RATE_LIMITS)).toEqual({ kind: "keep" });
    }
  });

  test("lets go when the home price growth was edited directly", () => {
    expect(followSalePrice(target, { ...now, appreciationPercent: 3 }, RATE_LIMITS)).toEqual({ kind: "release" });
  });

  test("reports a target that is out of reach at the new figures", () => {
    expect(followSalePrice(target, { ...now, holdingYears: 1 }, RATE_LIMITS)).toEqual({ kind: "out_of_range" });
    expect(followSalePrice(target, { ...now, purchasePrice: 0 }, RATE_LIMITS)).toEqual({ kind: "out_of_range" });
  });
});

describe("sliderRange", () => {
  const PRICE = { spread: 0.4, step: 5000, minSpan: 200000 };

  test("surrounds the value on round steps", () => {
    expect(sliderRange(425000, PRICE)).toEqual({ min: 255000, max: 595000 });
  });

  test("never has zero width, and never goes below zero", () => {
    expect(sliderRange(0, PRICE)).toEqual({ min: 0, max: 200000 });
    const small = sliderRange(10000, PRICE);
    expect(small.min).toBeGreaterThanOrEqual(0);
    expect(small.max - small.min).toBeGreaterThanOrEqual(200000);
  });

  test.each([0, 1, 4999, 10000, 425000, 9_999_999])("always contains the value it was made for (%d)", (value) => {
    expect(isWithinSliderRange(value, sliderRange(value, PRICE))).toBe(true);
  });

  test("treats an unusable value as nothing to move to", () => {
    expect(isWithinSliderRange(Number.NaN, { min: 0, max: 10 })).toBe(true);
    expect(isWithinSliderRange(Infinity, { min: 0, max: 10 })).toBe(true);
    expect(isWithinSliderRange(-5, { min: 0, max: 10 })).toBe(true);
    expect(sliderRange(Number.NaN, PRICE)).toEqual({ min: 0, max: 200000 });
  });
});
