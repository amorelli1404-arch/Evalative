import { describe, expect, it } from "vitest";
import {
  AFFORDABILITY_STORAGE_KEY,
  EMPTY_PROFILE,
  assessAffordability,
  monthlyHousingPayment,
  priceForPayment,
  readProfile,
  writeProfile,
  type AffordabilityLoan,
  type AffordabilityProfile,
  type AffordabilityReady,
} from "./affordability";

const LOAN: AffordabilityLoan = {
  price: 400000, downPaymentPercent: 20, interestRatePercent: 6, loanTermYears: 30, annualPropertyTaxPercent: 1.2, annualInsurance: 1800, annualHoa: 0, closingCostPercent: 3,
};
const PROFILE: AffordabilityProfile = { annualIncome: 120000, monthlyDebts: 500, cashAvailable: 100000, frontRatioPercent: 28, backRatioPercent: 36 };

function ready(profile: AffordabilityProfile, loan: AffordabilityLoan = LOAN): AffordabilityReady {
  const result = assessAffordability(profile, loan);
  if (result.status !== "ok") throw new Error(result.missing.join(", "));
  return result;
}

describe("monthlyHousingPayment", () => {
  it("works a hand-checked example", () => {
    // $320,000 at 6% over 30 years = $1,918.56; tax $400; insurance $150.
    expect(monthlyHousingPayment(LOAN)).toBeCloseTo(2468.56, 1);
  });

  it("priceForPayment is its exact inverse", () => {
    for (const loan of [LOAN, { ...LOAN, annualHoa: 3600, downPaymentPercent: 5 }, { ...LOAN, interestRatePercent: 0 }]) {
      const price = priceForPayment(loan, 3000);
      expect(monthlyHousingPayment(loan, price)).toBeCloseTo(3000, 6);
    }
    expect(priceForPayment(LOAN, 100)).toBe(0); // insurance alone is more than the allowance
  });
});

describe("assessAffordability", () => {
  it("a home that fits: ratios, cash and the ceiling", () => {
    const result = ready(PROFILE);
    expect(result.fits).toBe(true);
    expect(result.shortfalls).toEqual([]);
    expect(result.frontRatioPercent).toBe(24.7); // 2,468.56 / 10,000
    expect(result.backRatioPercent).toBe(29.7);
    expect(result.cashNeeded).toBeCloseTo(92000, 6);
    expect(result.maxHousingPayment).toBeCloseTo(2800, 6); // 28% of 10,000; 36% less debts would allow 3,100
    expect(result.maxPriceByCash).toBe(434782); // 100,000 / 0.23
    expect(monthlyHousingPayment(LOAN, result.maxPriceByIncome)).toBeCloseTo(2800, 0);
    expect(result.maxPrice).toBe(Math.min(result.maxPriceByIncome, 434782));
    expect(result.summary).toContain("This home fits");
  });

  it("heavy debts make the total-debt ratio the limit", () => {
    const result = ready({ ...PROFILE, monthlyDebts: 1500, cashAvailable: 1000000 });
    expect(result.maxHousingPayment).toBeCloseTo(2100, 6); // 3,600 - 1,500
    expect(result.bindingLimit).toBe("total_debt_ratio");
    expect(result.fits).toBe(false);
    expect(result.shortfalls).toHaveLength(1);
    expect(result.shortfalls[0]).toContain("39.7%");
    expect(result.summary).toContain("your existing debts");
  });

  it("too little cash is its own limit, with the amount short", () => {
    const result = ready({ ...PROFILE, cashAvailable: 50000 });
    expect(result.bindingLimit).toBe("cash");
    expect(result.maxPrice).toBe(217391);
    expect(result.fits).toBe(false);
    expect(result.shortfalls).toEqual(["You need $92,000 for the down payment and closing costs and have $50,000: $42,000 short."]);
  });

  it("income too low breaks both ratios", () => {
    const result = ready({ ...PROFILE, annualIncome: 60000 });
    expect(result.shortfalls).toHaveLength(2);
    expect(result.maxPrice).toBeLessThan(400000);
    expect(result.summary).toContain("out of reach");
  });

  it("debts that use the whole allowance support no purchase", () => {
    const result = ready({ ...PROFILE, monthlyDebts: 4000 });
    expect(result.maxHousingPayment).toBe(0);
    expect(result.maxPrice).toBe(0);
    expect(result.summary).toContain("do not support a purchase");
  });

  it("no cash is needed with nothing down and no closing costs", () => {
    const result = ready({ ...PROFILE, cashAvailable: 0 }, { ...LOAN, downPaymentPercent: 0, closingCostPercent: 0 });
    expect(result.maxPriceByCash).toBeNull();
    expect(result.cashNeeded).toBe(0);
    expect(result.bindingLimit).not.toBe("cash");
  });

  it("flags mortgage insurance under 20% down, and only then", () => {
    expect(ready(PROFILE, { ...LOAN, downPaymentPercent: 10 }).notes.some((n) => n.includes("mortgage insurance"))).toBe(true);
    expect(ready(PROFILE).notes.some((n) => n.includes("mortgage insurance"))).toBe(false);
  });

  it("looser ratios raise the ceiling", () => {
    const strict = ready({ ...PROFILE, cashAvailable: 1e7 });
    const loose = ready({ ...PROFILE, cashAvailable: 1e7, frontRatioPercent: 31, backRatioPercent: 43 });
    expect(loose.maxPrice).toBeGreaterThan(strict.maxPrice);
  });

  it("refuses to guess without an income", () => {
    const result = assessAffordability(EMPTY_PROFILE, LOAN);
    expect(result).toEqual({ status: "insufficient_data", missing: ["Your yearly income before tax"] });
    expect(assessAffordability({ ...PROFILE, monthlyDebts: Number.NaN }, { ...LOAN, price: 0 }).status).toBe("insufficient_data");
  });

  it("never prints a broken number", () => {
    for (const profile of [PROFILE, { ...PROFILE, monthlyDebts: 9000 }, { ...PROFILE, cashAvailable: 0 }]) {
      const result = ready(profile);
      for (const text of [result.summary, ...result.shortfalls, ...result.notes]) expect(text).not.toMatch(/NaN|Infinity|undefined/);
    }
  });
});

describe("profile storage", () => {
  function memory(initial: Record<string, string> = {}) {
    const data = { ...initial };
    return { getItem: (k: string) => (k in data ? data[k] : null), setItem: (k: string, v: string) => { data[k] = v; } };
  }

  it("round-trips", () => {
    const store = memory();
    expect(writeProfile(store, PROFILE)).toBe(true);
    expect(readProfile(store)).toEqual(PROFILE);
  });

  it("reads damaged or partial data as defaults", () => {
    expect(readProfile(memory())).toEqual(EMPTY_PROFILE);
    expect(readProfile(memory({ [AFFORDABILITY_STORAGE_KEY]: "nope" }))).toEqual(EMPTY_PROFILE);
    expect(readProfile(memory({ [AFFORDABILITY_STORAGE_KEY]: '{"annualIncome": 90000, "monthlyDebts": -4, "cashAvailable": "x"}' }))).toEqual({ ...EMPTY_PROFILE, annualIncome: 90000 });
  });

  it("survives blocked storage", () => {
    const blocked = { getItem: () => { throw new Error("x"); }, setItem: () => { throw new Error("x"); } };
    expect(readProfile(blocked)).toEqual(EMPTY_PROFILE);
    expect(writeProfile(blocked, PROFILE)).toBe(false);
  });
});
