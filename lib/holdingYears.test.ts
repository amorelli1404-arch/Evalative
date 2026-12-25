import { describe, expect, it } from "vitest";
import { decideRentVsBuy, decideSellVsRent, rentVsBuyBreakEvenYear, type DecisionReport } from "./decisions";
import { rentVsBuyInsight } from "./decisionInsight";
import { addedAlongTheWay, earningsOnMoneyKept, type MonthlyMoney, type YearlyGrowth } from "./holdingYears";
import { DEFAULT_ASSUMPTIONS as A, calculateInvestmentScenario, toInvestmentScenarioInputs, type PropertyAssumptions } from "./premiumTypes";

const FLAT: YearlyGrowth = { rentPercent: 0, costPercent: 0 };

const lead = (report: DecisionReport): [string, number] => {
  if (report.status !== "ok") throw new Error("the sample home has an answer");
  return [report.recommendedKey, report.advantage];
};

/** The same money followed month by month, as a bank statement would. */
function monthByMonth(upFront: number, m: MonthlyMoney, g: YearlyGrowth, years: number, percent: number): number {
  const rate = Math.pow(1 + percent / 100, 1 / 12) - 1;
  let balance = upFront;
  let paidIn = upFront;
  for (let month = 0; month < years * 12; month += 1) {
    const year = Math.floor(month / 12);
    const owning = m.runningCosts * Math.pow(1 + g.costPercent / 100, year) + (month < m.loanTermYears * 12 ? m.mortgagePayment : 0);
    const kept = owning - m.rent * Math.pow(1 + g.rentPercent / 100, year);
    balance = balance * (1 + rate) + kept;
    paidIn += kept;
  }
  return balance - paidIn;
}

describe("money over the years a home is kept", () => {
  it("earns what a month-by-month account would, with yearly rises and a loan that ends", () => {
    const m: MonthlyMoney = { rent: 2400, runningCosts: 900, mortgagePayment: 2100, loanTermYears: 5 };
    for (const g of [FLAT, { rentPercent: 3, costPercent: 2 }]) {
      expect(earningsOnMoneyKept(85_000, m, g, 9, 5)).toBeCloseTo(monthByMonth(85_000, m, g, 9, 5), 4);
    }
  });

  it("adds up only the years the rent falls short", () => {
    // Short by 1,200 in year one, then ahead once the rent has risen by half.
    expect(addedAlongTheWay({ rent: 1000, runningCosts: 1100, mortgagePayment: 0, loanTermYears: 30 }, { rentPercent: 50, costPercent: 0 }, 3)).toBeCloseTo(1200, 6);
  });
});

describe("the sample home", () => {
  it("rent or buy counts what the money kept by renting would earn", () => {
    expect(lead(decideRentVsBuy(A))).toEqual(["buy", 35_917]);
    expect(rentVsBuyBreakEvenYear(A)).toBe(4);
    expect(rentVsBuyInsight(A).dependence).toBe("Below about 3.1% a year, renting would come out ahead.");
  });

  it("the total return counts the money added along the way", () => {
    const { roiPercent, cashAddedLater } = calculateInvestmentScenario(toInvestmentScenarioInputs(A));
    expect(cashAddedLater).toBeCloseTo(53_994, 0);
    expect(roiPercent).toBeCloseTo(58.1, 1);
  });

  it("says when renting is ahead again after many years", () => {
    const report = decideRentVsBuy({ ...A, monthlyRent: 1500, annualAppreciationPercent: 3, interestRatePercent: 3, holdingYears: 30 });
    if (report.status !== "ok") throw new Error("it has an answer");
    expect(report.recommendedKey).toBe("rent");
    expect(report.breakEven.sentence).toBe("Buying pulls ahead of renting from year 8, but renting is ahead again from year 22.");
  });

  it("both decisions follow the yearly rises, and stay as they were without them", () => {
    expect(lead(decideSellVsRent(A))).toEqual(["rent_out", 88_013]);
    const rising: PropertyAssumptions = { ...A, annualRentGrowthPercent: 3, annualCostInflationPercent: 3 };
    // Rent of 28,800 and running costs of 10,725 a year, 0.6625 more years' worth over seven.
    expect(lead(decideSellVsRent(rising))[1] - 88_013).toBeCloseTo((28_800 - 10_725) * 0.662462, -1);
    expect(lead(decideRentVsBuy(rising))[1]).toBeGreaterThan(35_917);
  });
});
