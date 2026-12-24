/**
 * lib/advisor/figures.ts
 *
 * What every answer needs to say about its inputs: whose figure each one
 * is, whether it can be relied on, and where it came from. A real home
 * still holding the model's starting price or rent counts as not entered.
 */

import { formatChartValue } from "../chartScale";
import { isFigureEntered, type ConfirmableFigure } from "../enteredFigures";
import { DEFAULT_ASSUMPTIONS, type PropertyAssumptions } from "../premiumTypes";
import { roundEstimate } from "../workspaceAnalytics";
import { yearsText } from "./params";
import type { AdvisorContext, AnswerAction, AnswerAssumption, AnswerBody, AnswerSource, AssumptionSource } from "./types";

export const money = (value: number): string => formatChartValue(value, "currency");
export const signedMoney = (value: number): string => formatChartValue(value, "signedCurrency");
/** Rounded, for a sentence: a projection does not know the last dollar. */
export const about = (value: number): string => money(roundEstimate(value));
export const percent = (value: number): string => `${value < 0 ? "\u2212" : ""}${Number(Math.abs(value).toFixed(2))}%`;
export const count = (total: number, noun: string): string => `${total} ${noun}${total === 1 ? "" : "s"}`;

type Key = keyof PropertyAssumptions;

const LABELS: Record<Key, { label: string; format: (value: number) => string }> = {
  homeValue: { label: "Price", format: money },
  livingAreaSqft: { label: "Living area", format: (value) => `${value.toLocaleString("en-US")} sq ft` },
  monthlyRent: { label: "Rent a month", format: money },
  interestRatePercent: { label: "Mortgage rate", format: percent },
  loanTermYears: { label: "Loan term", format: yearsText },
  downPaymentPercent: { label: "Down payment", format: percent },
  annualHoa: { label: "HOA a year", format: money },
  annualInsurance: { label: "Insurance a year", format: money },
  annualMaintenancePercent: { label: "Maintenance, share of price a year", format: percent },
  annualPropertyTaxPercent: { label: "Property tax a year", format: percent },
  annualAppreciationPercent: { label: "Price growth a year", format: percent },
  holdingYears: { label: "Expected time in the home", format: yearsText },
  sellingCostPercent: { label: "Selling costs, share of sale price", format: percent },
  renovationBudget: { label: "Renovation budget", format: money },
  vacancyPercent: { label: "Rent lost to empty months", format: percent },
  managementPercent: { label: "Management, share of rent", format: percent },
  closingCostPercent: { label: "Closing costs, share of price", format: percent },
  annualRentGrowthPercent: { label: "Rent growth a year", format: percent },
  annualCostInflationPercent: { label: "Cost growth a year", format: percent },
};

function sourceOf(ctx: AdvisorContext, key: Key): AssumptionSource {
  const value = ctx.assumptions[key];
  if (ctx.kind === "sample") return value === DEFAULT_ASSUMPTIONS[key] ? "sample" : "entered";
  if (key === "homeValue" && ctx.evidence.isStartingPrice) return "starting";
  if (key === "livingAreaSqft" && ctx.evidence.isStartingArea) return "starting";
  const live: Partial<Record<Key, number | null>> = ctx.live;
  if (live[key] !== undefined && live[key] === value) return "live";
  // The workspace's own check already ruled out an untouched price.
  if (key === "homeValue" || key === "livingAreaSqft") return "entered";
  return value === DEFAULT_ASSUMPTIONS[key] && !ctx.confirmed.includes(key as ConfirmableFigure) ? "starting" : "entered";
}

export function assumptionRow(ctx: AdvisorContext, key: Key): AnswerAssumption {
  const { label, format } = LABELS[key];
  return { label, value: format(ctx.assumptions[key]), source: sourceOf(ctx, key) };
}

export const assumptionRows = (ctx: AdvisorContext, keys: readonly Key[]): AnswerAssumption[] => keys.map((key) => assumptionRow(ctx, key));
export const askedRow = (label: string, value: string): AnswerAssumption => ({ label, value, source: "question" });

/** The costs a landlord's monthly figure is made of. */
export const COST_KEYS = ["annualPropertyTaxPercent", "annualInsurance", "annualMaintenancePercent", "annualHoa", "vacancyPercent", "managementPercent"] as const;
export const LOAN_KEYS = ["downPaymentPercent", "interestRatePercent", "loanTermYears"] as const;

export const hasPrice = (ctx: AdvisorContext): boolean => ctx.assumptions.homeValue > 0 && !ctx.evidence.isStartingPrice;
export const hasRent = (ctx: AdvisorContext): boolean => ctx.assumptions.monthlyRent > 0 && (ctx.kind === "sample" || isFigureEntered("monthlyRent", ctx.assumptions.monthlyRent, ctx.confirmed));

/** Nobody has said how much is owed. A rate or a term alone leaves the starting loan amount in place. */
export function isStartingLoan(ctx: AdvisorContext): boolean {
  return ctx.kind !== "sample" && sourceOf(ctx, "downPaymentPercent") !== "entered";
}

/** What the price in the figures is. Never called a valuation unless it is one. */
export function priceName(ctx: AdvisorContext): string {
  if (ctx.kind === "sample") return "the sample price";
  return ctx.evidence.isPriceFromValuation ? "the computer estimate" : "the price you entered";
}

export const GO = {
  figures: { label: "Open the figures under Investment", tab: "financial" },
  rental: { label: "Open Rental", tab: "rental" },
  valuation: { label: "Open Valuation", tab: "valuation" },
  properties: { label: "Open My Properties", tab: "properties" },
  /** Left out where addresses cannot be looked up (AnswerPanel). */
  connect: { label: "Connect the address in My Properties", tab: "properties" },
  addOwn: { label: "Add a home with your own figures", tab: "properties" },
  kitchen: { label: "Open the kitchen estimate", tab: "kitchen" },
  renovation: { label: "Open the renovation plan", tab: "renovation" },
  scenarios: { label: "Try it in Scenarios", tab: "simulator" },
  sellOrRent: { label: "Open the full comparison", tab: "capital_decision", decision: "sell_vs_rent" },
} as const satisfies Record<string, AnswerAction>;

export function noPrice(ctx: AdvisorContext, whatFor: string): AnswerBody {
  const isEmpty = ctx.assumptions.homeValue <= 0;
  return {
    status: "missing",
    headline: `${whatFor} needs this home's price, and none has been entered yet.`,
    gaps: [isEmpty ? "The price is empty." : `The price in the figures is ${money(ctx.assumptions.homeValue)}, the model's starting figure. It says nothing about this home, so nothing is worked out from it.`, ...loadingGaps(ctx)],
    actions: [{ ...GO.figures, label: "Enter the price under Investment" }],
  };
}

export function rentGap(ctx: AdvisorContext): string {
  if (ctx.assumptions.monthlyRent <= 0) return "No rent has been entered, so monthly cash flow and total profit are left out.";
  return `The rent is still the model's starting figure of ${money(ctx.assumptions.monthlyRent)}, so monthly cash flow and total profit are left out.`;
}

/** The model works a loan out from the price; it is never a balance read from a lender. */
export function loanGaps(ctx: AdvisorContext): string[] {
  if (ctx.assumptions.downPaymentPercent >= 100) return [];
  const { downPaymentPercent, interestRatePercent, loanTermYears } = ctx.assumptions;
  const basis = "The loan is worked out from the down payment and rate as if it started today. A mortgage already partly paid off owes less.";
  if (!isStartingLoan(ctx)) return [basis];
  if (sourceOf(ctx, "interestRatePercent") === "entered" || sourceOf(ctx, "loanTermYears") === "entered") {
    return [`The loan amount has not been entered. This uses the model's starting one, ${percent(100 - downPaymentPercent)} of the price.`, basis];
  }
  return [`No loan details have been entered. This uses the model's starting loan: ${percent(downPaymentPercent)} down at ${percent(interestRatePercent)} over ${yearsText(loanTermYears)}.`, basis];
}

/** Price growth moves every projection more than anything else, so an untouched rate is named. */
export const isStartingGrowth = (ctx: AdvisorContext): boolean => sourceOf(ctx, "annualAppreciationPercent") === "starting";

export function growthGaps(ctx: AdvisorContext): string[] {
  const forecast = "Nobody knows how prices will move. This applies one growth rate every year.";
  return isStartingGrowth(ctx) ? [`${forecast} The rate of ${percent(ctx.assumptions.annualAppreciationPercent)} is the model's starting figure, not one for this area.`] : [forecast];
}

const RUNNING_COSTS = ["annualPropertyTaxPercent", "annualInsurance", "annualMaintenancePercent"] as const;

export function costGaps(ctx: AdvisorContext): string[] {
  return RUNNING_COSTS.every((key) => sourceOf(ctx, key) === "starting") ? ["Property tax, insurance and maintenance are still the model's starting figures."] : [];
}

/** Opens a sentence whose figure rests on a loan nobody entered. */
export const loanLead = (ctx: AdvisorContext): string => (isStartingLoan(ctx) && ctx.assumptions.downPaymentPercent < 100 ? "With the model's starting loan, " : "");
export const sentence = (text: string): string => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;

export function loadingGaps(ctx: AdvisorContext): string[] {
  if (ctx.loadError !== null) return [`Live data could not be read. ${ctx.loadError}`];
  return ctx.kind === "syncing" || ctx.isLoading ? ["Live data for this address has not arrived yet."] : [];
}

export function ownSource(ctx: AdvisorContext): AnswerSource {
  if (ctx.kind === "sample") return { name: "Sample figures", asOf: null, note: "They describe an example home, not yours.", kind: "demo" };
  return { name: "The figures held for this home", asOf: null, note: "Kept in this browser. Each one is marked above as live, entered by you or a starting figure.", kind: "user" };
}

/** Real listings and estimates are RentCast's; the same view shows labelled samples for the sample home. */
export function liveSource(ctx: AdvisorContext, name: string, asOf: string | null, note: string | null): AnswerSource {
  return ctx.kind === "sample" ? { name: "Sample data", asOf: null, note, kind: "demo" } : { name, asOf, note, kind: "data" };
}
