import { describe, expect, it } from "vitest";
import {
  decideRefinance,
  decideRenovateVsSell,
  decideRentVsBuy,
  decideSellVsRent,
  refinanceInputsFrom,
  renovateVsSellInputsFrom,
  type DecisionReport,
} from "./decisions";
import { influenceLine, refinanceInsight, renovateOrWaitInfluence, renovateVsSellInsight, rentVsBuyInsight, sellVsRentInsight, type DecisionInsight } from "./decisionInsight";
import { DEFAULT_ASSUMPTIONS, type PropertyAssumptions } from "./premiumTypes";

const BASE = DEFAULT_ASSUMPTIONS;
const recommended = (report: DecisionReport): string => (report.status === "ok" ? report.recommendedKey : "nothing");
/** Bought in cash for a short stay beside a high rent: renting loses whatever single figure changes. */
const UNMOVED: PropertyAssumptions = { ...BASE, downPaymentPercent: 100, monthlyRent: 9000, holdingYears: 3 };
/** The figure named in "Below about 3.1% a year, ...". */
const figureIn = (insight: DecisionInsight): number => Number(insight.dependence.match(/about \$?([\d,.]*\d)/)?.[1].replace(/,/g, ""));

describe("the figure an answer depends on most", () => {
  it("is home price growth for the sample home, with the growth at which renting would win", () => {
    const insight = rentVsBuyInsight(BASE);
    expect(insight.assumption).toBe("Home price growth");
    expect(insight.entered).toBe("4.2% a year");
    expect(insight.dependence).toMatch(/^Below about [\d.]+% a year, renting would come out ahead\.$/);
  });

  it("names a turning point the decision itself agrees with", () => {
    const turn = figureIn(rentVsBuyInsight(BASE));
    expect(recommended(decideRentVsBuy({ ...BASE, annualAppreciationPercent: turn + 0.1 }))).toBe("buy");
    expect(recommended(decideRentVsBuy({ ...BASE, annualAppreciationPercent: turn - 0.1 }))).toBe("rent");
    const other = figureIn(sellVsRentInsight(BASE));
    expect(recommended(decideSellVsRent({ ...BASE, annualAppreciationPercent: other + 0.1 }))).toBe("rent_out");
    expect(recommended(decideSellVsRent({ ...BASE, annualAppreciationPercent: other - 0.1 }))).toBe("sell");
  });

  it("counts whole years, and the year it names has the other answer", () => {
    const short = { ...BASE, holdingYears: 2 };
    const insight = rentVsBuyInsight(short);
    expect(insight.assumption).toBe("How long you keep the home");
    const year = Number(insight.dependence.match(/^At (\d+) years? instead, buying would come out ahead\.$/)?.[1]);
    expect(recommended(decideRentVsBuy({ ...short, holdingYears: year }))).toBe("buy");
    expect(recommended(decideRentVsBuy({ ...short, holdingYears: year - 1 }))).toBe("rent");
  });

  it("says so when nothing in reach changes the answer", () => {
    const insight = rentVsBuyInsight(UNMOVED);
    expect(insight.canFlip).toBe(false);
    expect(insight.dependence).toMatch(/^The answer stays the same anywhere from .+ to .+\.$/);
  });

  it("is one that can change the answer, even when another moves more money", () => {
    const short = sellVsRentInsight({ ...BASE, holdingYears: 2 });
    expect(short.assumption).toBe("Home price growth");
    expect(short.dependence).toMatch(/^Below about [\d.]+% a year, selling now would come out ahead\.$/);
    const bathroom = renovateVsSellInsight(renovateVsSellInputsFrom(BASE, "bathroom", 3));
    expect(bathroom.assumption).toBe("The value the work adds");
    expect(bathroom.dependence).toMatch(/^Above about \$[\d,]+, renovating first would come out ahead\.$/);
  });

  it("agrees with the break-even on the same card, to the hundred dollars", () => {
    const inputs = renovateVsSellInputsFrom(BASE, "kitchen_minor", 3);
    const report = decideRenovateVsSell(inputs);
    if (report.status !== "ok" || report.breakEven.value === null) throw new Error("the sample kitchen has a break-even");
    const turn = figureIn(renovateVsSellInsight(inputs));
    expect(turn - report.breakEven.value).toBeGreaterThanOrEqual(0);
    expect(turn - report.breakEven.value).toBeLessThan(100);
  });

  it("is what the work adds for a renovation, and the turning point is the break-even", () => {
    const inputs = renovateVsSellInputsFrom(BASE, "kitchen_minor", 3);
    const insight = renovateVsSellInsight(inputs);
    expect(insight.assumption).toBe("The value the work adds");
    const turn = figureIn(insight);
    expect(recommended(decideRenovateVsSell({ ...inputs, valueAdded: turn * 1.05 }))).toBe("renovate");
    expect(recommended(decideRenovateVsSell({ ...inputs, valueAdded: turn * 0.95 }))).toBe("sell_as_is");
  });

  it("is the new rate for a refinance, and tells the reader which rate to look for", () => {
    const inputs = refinanceInputsFrom(BASE);
    const insight = refinanceInsight(inputs);
    expect(insight.assumption).toBe("The new loan's rate");
    expect(insight.dependence).toMatch(/^Below about [\d.]+%, refinancing would come out ahead\.$/);
    const turn = figureIn(insight);
    expect(recommended(decideRefinance({ ...inputs, newRatePercent: turn - 0.1 }))).toBe("refinance");
    expect(recommended(decideRefinance({ ...inputs, newRatePercent: turn + 0.1 }))).toBe("keep");
  });

  it("gives the two amounts the answer is the difference of", () => {
    const home = decideRentVsBuy(BASE);
    if (home.status !== "ok") throw new Error("the sample home has an answer");
    const amounts = rentVsBuyInsight(BASE).reason.match(/\$[\d,]+/g)?.map((text) => Number(text.replace(/[$,]/g, ""))) ?? [];
    expect(amounts).toHaveLength(2);
    expect(Math.abs(Math.abs(amounts[0] - amounts[1]) - home.advantage)).toBeLessThanOrEqual(1);
  });

  it("says a home worth less than its loan would leave you short", () => {
    const { reason } = renovateVsSellInsight({ ...renovateVsSellInputsFrom(BASE, "kitchen_minor", 3), loanBalance: 900_000 });
    expect(reason).toMatch(/leave you \$[\d,]+ short\./);
  });

  it("does not name a turning point that reads the same as the figure entered", () => {
    const turn = figureIn(rentVsBuyInsight(BASE));
    const insight = rentVsBuyInsight({ ...BASE, annualAppreciationPercent: turn });
    expect(insight.dependence).toMatch(/^That is almost exactly where the answer changes to (renting|buying)\.$/);
  });

  it("always has a next step, and never a broken figure", () => {
    const homes = [BASE, { ...BASE, monthlyRent: 900 }, { ...BASE, homeValue: 90_000 }, { ...BASE, annualAppreciationPercent: -20 }, { ...BASE, downPaymentPercent: 100, interestRatePercent: 0 }, { ...BASE, holdingYears: 40 }];
    for (const home of homes) {
      const all = [
        rentVsBuyInsight(home),
        sellVsRentInsight(home),
        renovateVsSellInsight(renovateVsSellInputsFrom(home, "kitchen_minor")),
        refinanceInsight({ ...refinanceInputsFrom(BASE), yearsPlanned: 1, closingCosts: 0 }),
      ];
      for (const { reason, assumption, entered, dependence, nextStep } of all) {
        for (const text of [reason, assumption, entered, dependence, nextStep]) {
          expect(text.length).toBeGreaterThan(1);
          expect(text).not.toMatch(/NaN|undefined|Infinity|\d\.\d{4}|-0\b/);
        }
        expect(nextStep).toMatch(/\.$/);
      }
    }
  });
});
