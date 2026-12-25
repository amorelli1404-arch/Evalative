/**
 * lib/decisionKeyFigures.ts
 *
 * The figures an answer rests on, in words, for the row under it: what the
 * reader can check at a glance before opening the form, and where each comes
 * from. No figure is worked out here: each is one the decision itself read, or
 * one of its own costs (renovationSideCosts in ./decisions).
 */

import type { AssumptionKey } from "./assumptionStorage";
import { renovationSideCosts, type DecisionId, type RefinanceInputs, type RenovateVsSellInputs } from "./decisions";
import type { FigureKind } from "./figureKinds";
import { rentAndCostSentence } from "./growthCopy";
import type { FigureOrigin, RefinanceField, RenovationField } from "./ownFigures";
import type { PropertyAssumptions } from "./premiumTypes";

export interface KeyFigure {
  label: string;
  value: string;
  /** None for a choice, such as the project. */
  kind?: FigureKind;
  /** Why this figure and not another, where a reader could wonder. */
  note?: string;
}

const SIDE_COSTS = "Owning the home during the work, plus extra selling costs";

/** The price stands in for the home's value. It is called what it is, so nobody takes it for our estimate. */
const HOME_VALUE_LABEL: Record<FigureKind, string> = { sample: "Asking price", yours: "Price you entered", estimate: "Home value used", external: "Home value used" };
const PRICE_NOTE = "The price is used as the home's value, so every answer starts from the same figure.";

const homeValueFigure = (value: number, kind: FigureKind): KeyFigure => ({
  label: HOME_VALUE_LABEL[kind],
  value: usd(value),
  kind,
  ...(kind === "sample" || kind === "yours" ? { note: PRICE_NOTE } : {}),
});

/** The few that say the most about an answer, for a card: enough to see where its difference comes from. */
const MAIN_FIGURES: Record<DecisionId, readonly string[]> = {
  rent_vs_buy: ["Price of the home", "Rent you pay"],
  sell_vs_rent: [...Object.values(HOME_VALUE_LABEL), "Rent it would bring"],
  renovate_vs_sell: ["Renovation cost", "Value the work adds", SIDE_COSTS],
  refinance: ["Current rate", "New rate", "Refinancing fees"],
};

export const mainFigures = (id: DecisionId, figures: readonly KeyFigure[]): KeyFigure[] => figures.filter(({ label }) => MAIN_FIGURES[id].includes(label));

/** What to call a figure, from where it comes. */
export type KindOfOrigin = (origin: FigureOrigin) => FigureKind;

/** What owning the home costs a month, worked out from the same figures by the financing model. */
export interface MonthlyCosts {
  mortgagePayment: number;
  ownCost: number;
}

const usd = (value: number): string => `${value < 0 ? "\u2212" : ""}$${Math.round(Math.abs(value)).toLocaleString("en-US")}`;
const percent = (value: number): string => `${Math.round(value * 1000) / 1000}%`.replace("-", "\u2212");
const count = (value: number, unit: string): string => `${Math.round(value * 100) / 100} ${unit}${value === 1 ? "" : "s"}`;

const LOAN_PAYMENT: readonly AssumptionKey[] = ["homeValue", "downPaymentPercent", "interestRatePercent", "loanTermYears"];
const OWNING_COST: readonly AssumptionKey[] = [...LOAN_PAYMENT, "annualHoa", "annualInsurance", "annualMaintenancePercent", "annualPropertyTaxPercent"];

const ownership = (figures: PropertyAssumptions, monthly: MonthlyCosts, kindOf: KindOfOrigin): KeyFigure[] => [
  { label: "Monthly mortgage payment", value: usd(monthly.mortgagePayment), kind: kindOf({ workedOutFrom: LOAN_PAYMENT }) },
  { label: "Total monthly cost of owning", value: usd(monthly.ownCost), kind: kindOf({ workedOutFrom: OWNING_COST }) },
  { label: "Home price growth", value: `${percent(figures.annualAppreciationPercent)} a year`, kind: kindOf({ copyOf: "annualAppreciationPercent" }) },
];

export function rentVsBuyKeyFigures(figures: PropertyAssumptions, monthly: MonthlyCosts, kindOf: KindOfOrigin): KeyFigure[] {
  return [
    { label: "Expected time in the home", value: count(figures.holdingYears, "year"), kind: kindOf({ copyOf: "holdingYears" }) },
    { label: "Price of the home", value: usd(figures.homeValue), kind: kindOf({ copyOf: "homeValue" }) },
    { label: "Rent you pay", value: `${usd(figures.monthlyRent)} a month`, kind: kindOf({ copyOf: "monthlyRent" }), note: rentAndCostSentence(figures) },
    ...ownership(figures, monthly, kindOf),
  ];
}

export function sellVsRentKeyFigures(figures: PropertyAssumptions, monthly: MonthlyCosts, kindOf: KindOfOrigin): KeyFigure[] {
  return [
    { label: "Time you would keep it", value: count(figures.holdingYears, "year"), kind: kindOf({ copyOf: "holdingYears" }) },
    homeValueFigure(figures.homeValue, kindOf({ copyOf: "homeValue" })),
    { label: "Rent it would bring", value: `${usd(figures.monthlyRent)} a month`, kind: kindOf({ copyOf: "monthlyRent" }), note: rentAndCostSentence(figures) },
    ...ownership(figures, monthly, kindOf),
  ];
}

export function renovationKeyFigures(inputs: RenovateVsSellInputs, project: string, homeValueKind: FigureKind, kindOf: (field: RenovationField) => FigureKind): KeyFigure[] {
  return [
    { label: "Time for the work", value: count(inputs.monthsOfWork, "month"), kind: kindOf("monthsOfWork") },
    { label: "Project", value: project },
    { label: "Renovation cost", value: usd(inputs.renovationCost), kind: kindOf("renovationCost") },
    { label: "Value the work adds", value: usd(inputs.valueAdded), kind: kindOf("valueAdded") },
    { label: SIDE_COSTS, value: usd(renovationSideCosts(inputs)), kind: "estimate" },
    homeValueFigure(inputs.homeValue, homeValueKind),
    { label: "Still owed on the loan", value: usd(inputs.loanBalance), kind: kindOf("loanBalance") },
  ];
}

export function refinanceKeyFigures(inputs: RefinanceInputs, kindOf: (field: RefinanceField) => FigureKind): KeyFigure[] {
  return [
    { label: "Expected time in the home", value: count(inputs.yearsPlanned, "year"), kind: kindOf("yearsPlanned") },
    { label: "Still owed", value: usd(inputs.balance), kind: kindOf("balance") },
    { label: "Current rate", value: percent(inputs.currentRatePercent), kind: kindOf("currentRatePercent") },
    { label: "New rate", value: percent(inputs.newRatePercent), kind: kindOf("newRatePercent") },
    { label: "Refinancing fees", value: usd(inputs.closingCosts), kind: kindOf("closingCosts") },
    { label: "Years left on the loan", value: count(inputs.remainingYears, "year"), kind: kindOf("remainingYears") },
  ];
}
