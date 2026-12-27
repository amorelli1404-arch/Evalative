/**
 * lib/propertyOpportunities.ts
 *
 * What could improve the open property, each with the figures it rests on
 * and the section to open. Nothing here is a model of its own: verdict moves
 * come from lib/verdictSensitivity.ts, cash flow from calculateFinancing and
 * renovation from the user's plan (lib/renovationPlan.ts).
 *
 * A property kept in this browser is judged against sample comparables, so its
 * verdict moves are left out; its own cash flow and plan are not affected.
 */

import type { TabKey } from "../components/dashboard/PremiumDashboard";
import { calculateFinancing, type FinancingInputs } from "./premiumTypes";
import { summarisePlan, type PlanProject, type PlanSettings, type PlanSummary } from "./renovationPlan";
import { VERDICT_WORD } from "./verdictCopy";
import type { VerdictChange, VerdictLever } from "./verdictSensitivity";

export const MAX_OPPORTUNITIES = 4;

export interface Opportunity {
  id: string;
  title: string;
  detail: string;
  /** Whose figures it rests on. */
  basis: string;
  view: TabKey;
}

export interface OpportunityInput {
  /** The price is still the untouched starting figure, so nothing said about it would be about this property. */
  isStartingPrice: boolean;
  /** The rent is, so what it leaves each month is not this property's. */
  isStartingRent?: boolean;
  /** A property kept in this browser on the user's figures. */
  isOwnFigures: boolean;
  verdictChanges: readonly VerdictChange[];
  financing: FinancingInputs;
  monthlyCashFlow: number;
  /** From ownPlanSummary; null when there is no plan of the user's own. */
  plan: PlanSummary | null;
}

// Same output as formatCurrency in components/dashboard/ui.tsx, which a lib module cannot import.
const dollars = (value: number): string => value.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

/** Two rents far enough apart for the slope between them to be exact in practice. */
const RENT_PROBE = 1000;
/** Less of each extra dollar kept than this is none: vacancy or fees take it all. */
const MIN_KEPT_SHARE = 1e-6;

/**
 * The monthly rent at which cash flow is zero. Cash flow is a straight line
 * in rent, so two readings of the financing calculator give it. Null when
 * rent cannot change the cash flow, or the figures do not give a number.
 */
export function rentForZeroCashFlow(inputs: FinancingInputs): number | null {
  const cashFlowAt = (monthlyRentalEstimate: number) => calculateFinancing({ ...inputs, monthlyRentalEstimate }).monthlyRentalYield;
  const atNoRent = cashFlowAt(0);
  const keptShare = (cashFlowAt(RENT_PROBE) - atNoRent) / RENT_PROBE;
  if (!Number.isFinite(keptShare) || keptShare < MIN_KEPT_SHARE) return null;
  const rent = -atNoRent / keptShare;
  return Number.isFinite(rent) ? Math.max(0, rent) : null;
}

/**
 * The plan's totals, but only once a selected project carries the user's own
 * figures: a stored-nothing plan reads as national averages, which say
 * nothing about this property.
 */
export function ownPlanSummary(projects: readonly PlanProject[], settings: PlanSettings): PlanSummary | null {
  const hasOwnProject = projects.some((project) => project.isSelected && project.basis === "own" && project.cost > 0);
  return hasOwnProject ? summarisePlan([...projects], settings) : null;
}

function verdictOpportunity(change: VerdictChange): Opportunity {
  const word = VERDICT_WORD[change.resultingRating];
  const gap = Math.abs(change.thresholdValue - change.currentValue);
  const shared = { id: `verdict-${change.lever}`, basis: "The same sum with one figure changed. Not a forecast." };
  if (change.lever === "price") {
    return { ...shared, title: `A price of ${dollars(change.thresholdValue)} or less`, detail: `The verdict would read ${word}. That is ${dollars(gap)} below the price used here.`, view: "financial" };
  }
  if (change.lever === "rent") {
    return { ...shared, title: `A rent of ${dollars(change.thresholdValue)} a month or more`, detail: `The verdict would read ${word}. That is ${dollars(gap)} above the rent used here.`, view: "rental" };
  }
  return { ...shared, title: `A mortgage rate of ${change.thresholdValue}% or lower`, detail: `The verdict would read ${word}. The rate used here is ${Number(change.currentValue.toFixed(3))}%.`, view: "financial" };
}

function zeroCashFlowOpportunity({ financing, monthlyCashFlow, isStartingRent }: OpportunityInput): Opportunity | null {
  if (isStartingRent || Math.round(monthlyCashFlow) >= 0) return null;
  const rent = rentForZeroCashFlow(financing);
  if (rent === null) return null;
  const covering = Math.ceil(rent);
  return {
    id: "zero-cash-flow",
    title: `${dollars(covering)} a month in rent would cover the costs`,
    detail: `At the rent used here, ${dollars(financing.monthlyRentalEstimate)}, the property runs ${dollars(-Math.round(monthlyCashFlow))} short each month.`,
    basis: "The price, loan, vacancy and running costs entered. Check them against rental comparables.",
    view: "rental",
  };
}

function planOpportunity({ plan }: OpportunityInput): Opportunity | null {
  if (plan === null || plan.selectedCount === 0 || Math.round(plan.netGain) <= 0) return null;
  return {
    id: "renovation-plan",
    title: `The renovation plan could leave ${dollars(plan.netGain)} at sale`,
    detail: `It costs ${dollars(plan.totalCost)}. The gain is after selling costs and the cost of holding the property during the work.`,
    basis: "The figures in the plan, including any national averages kept in it.",
    view: "renovation",
  };
}

/** At most four, the ones a buyer controls most first. */
export function buildOpportunities(input: OpportunityInput): Opportunity[] {
  if (input.isStartingPrice) return [];
  const verdictRow = (lever: VerdictLever): Opportunity | null => {
    const change = input.isOwnFigures ? undefined : input.verdictChanges.find((entry) => entry.lever === lever && entry.direction === "improves");
    return change ? verdictOpportunity(change) : null;
  };
  return [verdictRow("price"), zeroCashFlowOpportunity(input), planOpportunity(input), verdictRow("rent"), verdictRow("rate")]
    .filter((entry): entry is Opportunity => entry !== null)
    .slice(0, MAX_OPPORTUNITIES);
}
