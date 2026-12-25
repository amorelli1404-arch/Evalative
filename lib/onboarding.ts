/**
 * lib/onboarding.ts
 *
 * The rules behind the first-time setup's forms: how its steps follow each
 * other, and how what was typed becomes a browser-kept home. A figure left
 * blank stays the model's starting one and is reported as not entered, never
 * as the user's. When the setup is shown is in lib/setupSession.ts.
 */

import { enteredFigures, type ConfirmableFigure, type ConfirmedFigures } from "./enteredFigures";
import { localRow, type LocalProperty } from "./localPortfolio";
import { DEFAULT_ASSUMPTIONS, type PropertyAssumptions } from "./premiumTypes";
import { FIRST_STEP, ONBOARDING_STEPS, type OnboardingStep, type WorkspaceProfile } from "./profile";
import { EMPTY_FACTS_DRAFT, FACT_LIMITS, validateFactsDraft, type EnteredFacts } from "./propertyFacts";
import { formatMetricValue } from "./scenarioCompare";

// ---------------------------------------------------------------------------
// The order of its steps
// ---------------------------------------------------------------------------

/** The step after (1) or before (-1). Finances are only asked for a home: one this setup added or one looked up by its address. */
export function adjacentStep(step: OnboardingStep, direction: 1 | -1, hasHome: boolean): OnboardingStep {
  const steps = ONBOARDING_STEPS.filter((key) => hasHome || key !== "finances" || key === step);
  const index = steps.indexOf(step) + direction;
  return steps[Math.min(steps.length - 1, Math.max(0, index))];
}

/** Where the setup resumes: at its first step until it was started, and finances mean nothing once their home is gone. */
export function resumedStep({ status, step }: WorkspaceProfile["onboarding"], hasHome: boolean): OnboardingStep {
  if (status !== "started") return FIRST_STEP;
  return step === "finances" && !hasHome ? "property" : step;
}

// ---------------------------------------------------------------------------
// The home
// ---------------------------------------------------------------------------

export const MAX_LIVING_AREA_SQFT = 100_000;

export interface HomeDraft {
  name: string;
  location: string;
  propertyType: string;
  bedrooms: string;
  bathrooms: string;
  livingArea: string;
}
export const EMPTY_HOME_DRAFT: HomeDraft = { name: "", location: "", propertyType: "", bedrooms: "", bathrooms: "", livingArea: "" };

type Errors<Draft> = Partial<Record<keyof Draft, string>>;

/** A typed figure; "$", "%", commas and spaces are ignored. Null when it is not a plain number of zero or more. */
function readFigure(text: string): number | null {
  const cleaned = text.replace(/[$,%\s]/g, "");
  return /^(\d+\.?\d*|\.\d+)$/.test(cleaned) ? Number(cleaned) : null;
}

const isBlank = (text: string): boolean => text.trim() === "";
const textOf = (value: number | undefined): string => (value === undefined ? "" : String(value));

/** The figure, null when left blank, or "invalid" when it is not above zero and within the limit. */
function positive(text: string, max: number): number | null | "invalid" {
  if (isBlank(text)) return null;
  const value = readFigure(text);
  return value !== null && value > 0 && value <= max ? value : "invalid";
}

export interface CheckedHome {
  facts: EnteredFacts;
  livingAreaSqft: number | null;
  errors: Errors<HomeDraft>;
}

export function checkHomeDraft(draft: HomeDraft, currentYear: number): CheckedHome {
  const { propertyType, bedrooms, bathrooms } = draft;
  const { facts, errors } = validateFactsDraft({ ...EMPTY_FACTS_DRAFT, propertyType, bedrooms, bathrooms }, currentYear);
  const area = positive(draft.livingArea, MAX_LIVING_AREA_SQFT);
  return {
    facts,
    livingAreaSqft: area === "invalid" ? null : area,
    errors: {
      ...(isBlank(draft.name) && { name: "Give the property a name, such as its street address." }),
      ...(errors.propertyType && { propertyType: errors.propertyType }),
      ...(errors.bedrooms && { bedrooms: errors.bedrooms }),
      ...(errors.bathrooms && { bathrooms: errors.bathrooms }),
      ...(area === "invalid" && { livingArea: `Enter a size above 0 and up to ${MAX_LIVING_AREA_SQFT.toLocaleString("en-US")} sq ft.` }),
    },
  };
}

export function homeDraftFrom(property: LocalProperty, facts: EnteredFacts, confirmed?: ConfirmedFigures): HomeDraft {
  return {
    name: property.name,
    location: property.location,
    propertyType: facts.propertyType ?? "",
    bedrooms: textOf(facts.bedrooms),
    bathrooms: textOf(facts.bathrooms),
    livingArea: enteredFigures(property.assumptions, confirmed).area ? String(property.assumptions.livingAreaSqft) : "",
  };
}

/** Blank means the model's starting size, which the workspace shows as not known. */
export const withLivingArea = (assumptions: PropertyAssumptions, sqft: number | null): PropertyAssumptions => ({ ...assumptions, livingAreaSqft: sqft ?? DEFAULT_ASSUMPTIONS.livingAreaSqft });

// ---------------------------------------------------------------------------
// Its figures
// ---------------------------------------------------------------------------

export interface FiguresDraft {
  value: string;
  purchasePrice: string;
  isPaidOff: boolean;
  loanBalance: string;
  rate: string;
  yearsLeft: string;
  rent: string;
}
export const EMPTY_FIGURES_DRAFT: FiguresDraft = { value: "", purchasePrice: "", isPaidOff: false, loanBalance: "", rate: "", yearsLeft: "", rent: "" };

const MAX_RATE_PERCENT = 30;
const MAX_LOAN_YEARS = 50;
const MAX_MONTHLY_RENT = 1_000_000;

export type SetupFigures = Pick<PropertyAssumptions, "homeValue" | "monthlyRent" | "downPaymentPercent" | "interestRatePercent" | "loanTermYears">;

export interface CheckedFigures {
  /** Every figure the step covers: the user's, or the starting one where it was left blank. */
  figures: SetupFigures;
  purchasePrice: number | undefined;
  errors: Errors<FiguresDraft>;
}

function checkLoan(draft: FiguresDraft, value: number | null): { figures: Partial<SetupFigures>; errors: Errors<FiguresDraft> } {
  if (draft.isPaidOff) return { figures: { downPaymentPercent: 100 }, errors: {} };
  const balance = positive(draft.loanBalance, FACT_LIMITS.maxPurchasePrice);
  const rate = isBlank(draft.rate) ? null : readFigure(draft.rate);
  const years = positive(draft.yearsLeft, MAX_LOAN_YEARS);
  const errors: Errors<FiguresDraft> = {
    ...(balance === "invalid" && { loanBalance: "Enter what you still owe, above $0, or leave it blank." }),
    ...(balance === null && !(isBlank(draft.rate) && isBlank(draft.yearsLeft)) && { loanBalance: "Add what you still owe, or clear the rate and the years." }),
    ...(typeof balance === "number" && value === null && { loanBalance: "Add the price or value above first, so the loan can be compared with it." }),
    ...(typeof balance === "number" && value !== null && balance > value && { loanBalance: "This is more than the price or value above. The analysis cannot work with a loan larger than the home\u2019s value yet." }),
    ...(!isBlank(draft.rate) && (rate === null || rate > MAX_RATE_PERCENT) && { rate: `Enter a rate from 0 to ${MAX_RATE_PERCENT} percent.` }),
    ...(years === "invalid" && { yearsLeft: `Enter the years left, up to ${MAX_LOAN_YEARS}.` }),
  };
  if (Object.keys(errors).length > 0 || typeof balance !== "number" || value === null) return { figures: {}, errors };
  return {
    figures: {
      downPaymentPercent: ((value - balance) / value) * 100,
      ...(rate !== null && { interestRatePercent: rate }),
      ...(typeof years === "number" && { loanTermYears: years }),
    },
    errors,
  };
}

export function checkFiguresDraft(draft: FiguresDraft, currentYear: number): CheckedFigures {
  const value = positive(draft.value, FACT_LIMITS.maxPurchasePrice);
  const rent = positive(draft.rent, MAX_MONTHLY_RENT);
  const paid = validateFactsDraft({ ...EMPTY_FACTS_DRAFT, purchasePrice: draft.purchasePrice }, currentYear);
  const loan = checkLoan(draft, value === "invalid" ? null : value);
  const { homeValue, monthlyRent, downPaymentPercent, interestRatePercent, loanTermYears } = DEFAULT_ASSUMPTIONS;
  return {
    figures: {
      homeValue: typeof value === "number" ? value : homeValue,
      monthlyRent: typeof rent === "number" ? rent : monthlyRent,
      downPaymentPercent, interestRatePercent, loanTermYears,
      ...loan.figures,
    },
    purchasePrice: paid.facts.purchasePrice,
    errors: {
      ...loan.errors,
      ...(value === "invalid" && { value: "Enter a price or value above $0, or leave it blank." }),
      ...(rent === "invalid" && { rent: "Enter a monthly rent above $0, or leave it blank." }),
      ...(paid.errors.purchasePrice && { purchasePrice: paid.errors.purchasePrice }),
    },
  };
}

export interface FigureChanges {
  /** Only what the user changed in the form. Anything else keeps its value, on screen and saved. */
  figures: Partial<SetupFigures>;
  /** Typed figures that equal the model's starting ones, which nothing else would tell apart. */
  confirmed: Partial<Record<ConfirmableFigure, boolean>>;
}

/** What to save, given how the form was filled when it opened. */
export function figureChanges(initial: FiguresDraft, draft: FiguresDraft, { figures }: CheckedFigures): FigureChanges {
  const isChanged = (key: keyof FiguresDraft) => initial[key] !== draft[key];
  const hasBalance = !isBlank(draft.loanBalance);
  // The loan is kept as a share of the price, so a new price moves the share that keeps the balance.
  const isLoanChanged = isChanged("isPaidOff") || isChanged("loanBalance") || (isChanged("value") && hasBalance && !draft.isPaidOff);
  // That share only means the balance against the price in the form, so the two are always saved together.
  const isPriceSaved = isChanged("value") || (isLoanChanged && hasBalance && !draft.isPaidOff);
  const isTypedDefault = (key: "homeValue" | "monthlyRent" | "downPaymentPercent", isTyped: boolean) => isTyped && figures[key] === DEFAULT_ASSUMPTIONS[key];
  return {
    figures: {
      ...(isPriceSaved && { homeValue: figures.homeValue }),
      ...(isChanged("rent") && { monthlyRent: figures.monthlyRent }),
      ...(isLoanChanged && { downPaymentPercent: figures.downPaymentPercent }),
      ...(isChanged("rate") && { interestRatePercent: figures.interestRatePercent }),
      ...(isChanged("yearsLeft") && { loanTermYears: figures.loanTermYears }),
    },
    confirmed: {
      ...(isPriceSaved && { homeValue: isTypedDefault("homeValue", !isBlank(draft.value)) }),
      ...(isChanged("rent") && { monthlyRent: isTypedDefault("monthlyRent", !isBlank(draft.rent)) }),
      ...(isLoanChanged && { downPaymentPercent: isTypedDefault("downPaymentPercent", hasBalance && !draft.isPaidOff) }),
    },
  };
}

export function figuresDraftFrom(property: LocalProperty, facts: EnteredFacts, confirmed?: ConfirmedFigures): FiguresDraft {
  const { assumptions: a } = property;
  const known = enteredFigures(a, confirmed);
  const isPaidOff = a.downPaymentPercent === 100;
  const hasLoan = known.price && known.loan && !isPaidOff;
  return {
    value: known.price ? String(a.homeValue) : "",
    purchasePrice: textOf(facts.purchasePrice),
    isPaidOff,
    loanBalance: hasLoan ? String(Math.round(localRow(property).loanBalance)) : "",
    rate: hasLoan && a.interestRatePercent !== DEFAULT_ASSUMPTIONS.interestRatePercent ? String(a.interestRatePercent) : "",
    yearsLeft: hasLoan && a.loanTermYears !== DEFAULT_ASSUMPTIONS.loanTermYears ? String(a.loanTermYears) : "",
    rent: known.rent ? String(a.monthlyRent) : "",
  };
}

// ---------------------------------------------------------------------------
// The summary at the end
// ---------------------------------------------------------------------------

export interface SetupSummary {
  entered: { label: string; value: string }[];
  missing: string[];
  /** What the analysis uses instead of a missing price or rent; null when both were entered. */
  startingNote: string | null;
}

const money = (value: number): string => formatMetricValue("currency", value);

export function summariseSetup(property: LocalProperty, facts: EnteredFacts, confirmed?: ConfirmedFigures): SetupSummary {
  const { assumptions: a } = property;
  const known = enteredFigures(a, confirmed);
  const loan = !known.loan ? null : a.downPaymentPercent === 100 ? "Paid off" : known.price ? money(localRow(property).loanBalance) : null;
  const lines: [string, string | null][] = [
    ["Location", property.location || null],
    ["Property type", facts.propertyType ?? null],
    ["Bedrooms", facts.bedrooms === undefined ? null : String(facts.bedrooms)],
    ["Bathrooms", facts.bathrooms === undefined ? null : String(facts.bathrooms)],
    ["Living area", known.area ? `${a.livingAreaSqft.toLocaleString("en-US")} sq ft` : null],
    ["Price or value", known.price ? money(a.homeValue) : null],
    ["What you paid", facts.purchasePrice === undefined ? null : money(facts.purchasePrice)],
    ["Mortgage", loan],
    ["Monthly rent", known.rent ? money(a.monthlyRent) : null],
  ];
  const starting = [known.price ? "" : `a price of ${money(a.homeValue)}`, known.rent ? "" : `a rent of ${money(a.monthlyRent)} a month`].filter(Boolean);
  return {
    entered: lines.flatMap(([label, value]) => (value === null ? [] : [{ label, value }])),
    missing: lines.filter(([, value]) => value === null).map(([label]) => label),
    startingNote: starting.length === 0 ? null : `Until you add your own, the analysis starts from ${starting.join(" and ")}. ${starting.length === 1 ? "That figure is" : "Those figures are"} not about this home.`,
  };
}
