import { describe, expect, it } from "vitest";
import { buildCashFlowSteps } from "./cashFlowSteps";
import { calculateFinancing } from "./premiumTypes";

const amounts = { rent: 2400, vacancy: 120, management: 180, runningCosts: 700, mortgage: 1200 };
const stepOf = (result: ReturnType<typeof buildCashFlowSteps>, key: string) => result.steps.find((step) => step.key === key)!;

describe("buildCashFlowSteps", () => {
  it("runs from the rent, through each cost, to what is left", () => {
    const result = buildCashFlowSteps(amounts);
    expect(result.steps.map((step) => step.key)).toEqual(["rent", "vacancy", "management", "runningCosts", "mortgage", "left"]);
    expect(result.left).toBe(200);
    expect(stepOf(result, "left").amount).toBe(200);
  });

  it("starts each cost where the one before it stopped", () => {
    const { steps } = buildCashFlowSteps(amounts);
    expect(steps[1].start + steps[1].length).toBeCloseTo(1);
    for (let i = 2; i < 5; i += 1) expect(steps[i].start + steps[i].length).toBeCloseTo(steps[i - 1].start);
  });

  it("keeps zero at the left edge while the month ends with money over", () => {
    expect(buildCashFlowSteps(amounts).zero).toBe(0);
  });

  it("draws a shortfall to the left of the zero line", () => {
    const result = buildCashFlowSteps({ ...amounts, mortgage: 2000 });
    expect(result.left).toBe(-600);
    expect(result.zero).toBeCloseTo(600 / 3000);
    expect(stepOf(result, "left").start).toBeCloseTo(0);
    expect(stepOf(result, "left").start + stepOf(result, "left").length).toBeCloseTo(result.zero);
    expect(stepOf(result, "rent").start).toBeCloseTo(result.zero);
  });

  it("leaves out costs of nothing", () => {
    const keys = buildCashFlowSteps({ ...amounts, vacancy: 0, management: 0 }).steps.map((step) => step.key);
    expect(keys).toEqual(["rent", "runningCosts", "mortgage", "left"]);
  });

  it("stays on the scale with no rent, and with nothing at all", () => {
    const noRent = buildCashFlowSteps({ ...amounts, rent: 0 });
    expect(noRent.zero).toBe(1);
    noRent.steps.forEach((step) => {
      expect(step.start).toBeGreaterThanOrEqual(-1e-9);
      expect(step.start + step.length).toBeLessThanOrEqual(1 + 1e-9);
    });
    const nothing = buildCashFlowSteps({ rent: 0, vacancy: 0, management: 0, runningCosts: 0, mortgage: 0 });
    nothing.steps.forEach((step) => expect(Number.isFinite(step.start + step.length)).toBe(true));
  });

  it("ends on the financing engine's own cash flow", () => {
    const financing = calculateFinancing({
      purchasePrice: 425000, downPaymentPercent: 20, interestRatePercent: 6.5, loanTermYears: 30, annualHoa: 600, annualInsurance: 1500,
      annualMaintenancePercent: 1, annualPropertyTaxPercent: 1.1, monthlyRentalEstimate: 2400, vacancyPercent: 5, managementPercent: 8,
    });
    const result = buildCashFlowSteps({
      rent: 2400,
      vacancy: financing.monthlyVacancyLoss,
      management: financing.monthlyManagement,
      runningCosts: financing.monthlyHoa + financing.monthlyInsurance + financing.monthlyMaintenance + financing.monthlyPropertyTax,
      mortgage: financing.monthlyMortgagePayment,
    });
    expect(result.left).toBeCloseTo(financing.monthlyRentalYield, 6);
  });
});
