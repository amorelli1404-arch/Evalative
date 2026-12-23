/**
 * lib/modelInputs.ts
 *
 * How the investment model's inputs are laid out: which group each belongs
 * to, the short name it goes under, and the unit shown inside its box. Every
 * assumption the model has appears in exactly one group (pinned by a test),
 * so none can drop out of the form unseen. Order and wording only: no figure
 * is computed here.
 */

import type { AssumptionKey } from "./assumptionStorage";
import type { PropertyAssumptions } from "./premiumTypes";
import { diffAssumptions, type NamedScenario } from "./scenarioCompare";

export type ModelInputGroupKey = "purchase" | "income" | "expenses" | "exit";

export interface ModelInputGroup {
  key: ModelInputGroupKey;
  title: string;
  /** What a first answer needs. */
  keys: readonly AssumptionKey[];
  /** The rest, folded away under "Advanced assumptions". */
  advanced: readonly AssumptionKey[];
}

export const MODEL_INPUT_GROUPS: readonly ModelInputGroup[] = [
  {
    key: "purchase",
    title: "Purchase",
    keys: ["homeValue", "downPaymentPercent", "interestRatePercent"],
    advanced: ["renovationBudget", "loanTermYears", "closingCostPercent", "livingAreaSqft"],
  },
  { key: "income", title: "Income", keys: ["monthlyRent"], advanced: ["vacancyPercent", "annualRentGrowthPercent"] },
  {
    key: "expenses",
    title: "Expenses",
    keys: ["annualPropertyTaxPercent", "annualInsurance"],
    advanced: ["annualHoa", "annualMaintenancePercent", "managementPercent", "annualCostInflationPercent"],
  },
  { key: "exit", title: "Exit", keys: ["holdingYears", "annualAppreciationPercent"], advanced: ["sellingCostPercent"] },
];

export interface ModelInputCopy {
  label: string;
  prefix?: string;
  suffix?: string;
}

/** The name beside each box and the unit inside it. */
export const MODEL_INPUT_COPY: Record<AssumptionKey, ModelInputCopy> = {
  homeValue: { label: "Asking / purchase price", prefix: "$" },
  livingAreaSqft: { label: "Living area", suffix: "sq ft" },
  monthlyRent: { label: "Market rent", prefix: "$", suffix: "/mo" },
  interestRatePercent: { label: "Interest rate", suffix: "%" },
  loanTermYears: { label: "Loan term", suffix: "years" },
  downPaymentPercent: { label: "Down payment", suffix: "%" },
  annualHoa: { label: "HOA", prefix: "$", suffix: "/yr" },
  annualInsurance: { label: "Insurance", prefix: "$", suffix: "/yr" },
  annualMaintenancePercent: { label: "Maintenance, of value", suffix: "%/yr" },
  annualPropertyTaxPercent: { label: "Property tax", suffix: "%/yr" },
  annualAppreciationPercent: { label: "Appreciation", suffix: "%/yr" },
  holdingYears: { label: "Holding period", suffix: "years" },
  sellingCostPercent: { label: "Selling costs", suffix: "%" },
  renovationBudget: { label: "Renovation budget", prefix: "$" },
  vacancyPercent: { label: "Vacancy", suffix: "% of rent" },
  managementPercent: { label: "Management", suffix: "% of rent" },
  closingCostPercent: { label: "Closing costs", suffix: "% of price" },
  annualRentGrowthPercent: { label: "Rent growth", suffix: "%/yr" },
  annualCostInflationPercent: { label: "Cost inflation", suffix: "%/yr" },
};

/** The saved scenario whose inputs are exactly the ones on screen, or null when they are not saved under any name. */
export function scenarioMatching(assumptions: PropertyAssumptions, scenarios: readonly NamedScenario[]): NamedScenario | null {
  return scenarios.find((scenario) => diffAssumptions(assumptions, scenario.assumptions).length === 0) ?? null;
}
