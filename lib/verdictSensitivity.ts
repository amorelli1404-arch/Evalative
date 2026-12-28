/**
 * lib/verdictSensitivity.ts
 *
 * "What would change the verdict?" The investment assessment is a pure
 * function of the shared assumptions and the valuation evidence, so the
 * answer is found by re-running that same assessment with one input moved:
 * the purchase price, the rent or the mortgage rate. Nothing here is a
 * separate model -- every threshold reported is a value at which the real
 * assessment returns a different rating.
 */

import type { StartingFigure } from "./enteredFigures";
import type { TabKey } from "../components/dashboard/PremiumDashboard";
import { VERDICT_WORD } from "./verdictCopy";
import {
  DEFAULT_ASSUMPTIONS,
  calculateInvestmentScenario,
  toFinancingInputs,
  toInvestmentScenarioInputs,
  type InvestmentScenarioOutput,
  type PropertyAssumptions,
} from "./premiumTypes";
import {
  calculateAcquisitionCosts,
  calculateInvestmentAssessment,
  calculateYieldMetrics,
  type AcquisitionCosts,
  type AssessmentRating,
  type InvestmentAssessment,
  type YieldMetrics,
} from "./workspaceAnalytics";

/** The part of the valuation evidence the assessment depends on. */
export interface ValuationBasis {
  estimatedValue: number | null;
  confidence: number | null;
  isSampleData: boolean;
}

export interface PropertyAssessment {
  acquisition: AcquisitionCosts;
  yields: YieldMetrics;
  baseCase: InvestmentScenarioOutput;
  assessment: InvestmentAssessment;
}

/** The full chain from assumptions to verdict, shared by the workspace and the sensitivity search. */
export function assessProperty(assumptions: PropertyAssumptions, basis: ValuationBasis): PropertyAssessment {
  const acquisition = calculateAcquisitionCosts({
    purchasePrice: assumptions.homeValue,
    downPaymentPercent: assumptions.downPaymentPercent,
    closingCostPercent: assumptions.closingCostPercent,
    renovationBudget: assumptions.renovationBudget,
  });
  const yields = calculateYieldMetrics(toFinancingInputs(assumptions), acquisition.totalAcquisitionCost);
  const baseCase = calculateInvestmentScenario(toInvestmentScenarioInputs(assumptions));
  const assessment = calculateInvestmentAssessment({
    askingPrice: assumptions.homeValue,
    estimatedValue: basis.estimatedValue,
    valuationConfidence: basis.confidence,
    isSampleData: basis.isSampleData,
    monthlyCashFlow: baseCase.monthlyCashFlow,
    cashOnCashPercent: baseCase.cashOnCashReturnPercent,
    grossYieldPercent: yields.grossYieldPercent,
    dscr: yields.dscr,
  });
  return { acquisition, yields, baseCase, assessment };
}

export type VerdictLever = "price" | "rent" | "rate";

export interface VerdictChange {
  lever: VerdictLever;
  direction: "improves" | "weakens";
  currentValue: number;
  /** The nearest searched value at which the rating is different. */
  thresholdValue: number;
  /** The searched value one step closer to today, where the rating is still the current one. */
  previousValue: number;
  resultingRating: AssessmentRating;
}

/** How far each input is moved, and in what steps. Search limits, not forecasts. */
export const SENSITIVITY_RANGE = {
  price: { stepPercent: 0.5, maxPercent: 30, roundTo: 100 },
  rent: { step: 25, maxPercent: 50 },
  rate: { step: 0.125, maxPoints: 3, floor: 0.5 },
} as const;

const RATING_RANK: Record<AssessmentRating, number> = { avoid: 0, hold: 1, buy: 2 };

interface LeverSearch {
  lever: VerdictLever;
  key: "homeValue" | "monthlyRent" | "interestRatePercent";
  steps: number;
  /** Value `index` steps away from today in the favorable (+1) or unfavourable (-1) direction. */
  valueAt: (index: number, favorable: 1 | -1) => number;
}

function leverSearches(a: PropertyAssumptions): LeverSearch[] {
  const { price, rent, rate } = SENSITIVITY_RANGE;
  return [
    {
      lever: "price",
      key: "homeValue",
      steps: Math.round(price.maxPercent / price.stepPercent),
      // A lower price is the favorable direction.
      valueAt: (i, f) => Math.round((a.homeValue * (1 - (f * i * price.stepPercent) / 100)) / price.roundTo) * price.roundTo,
    },
    {
      lever: "rent",
      key: "monthlyRent",
      steps: Math.floor((a.monthlyRent * (rent.maxPercent / 100)) / rent.step),
      valueAt: (i, f) => a.monthlyRent + f * i * rent.step,
    },
    {
      lever: "rate",
      key: "interestRatePercent",
      steps: Math.round(rate.maxPoints / rate.step),
      // A lower rate is the favorable direction.
      valueAt: (i, f) => Math.max(rate.floor, Math.round((a.interestRatePercent - f * i * rate.step) * 1000) / 1000),
    },
  ];
}

/**
 * The first step (1..steps) at which `isChanged` holds, or null. Each lever
 * moves the score in one direction only, so a binary search finds it.
 */
function firstChangedStep(steps: number, isChanged: (index: number) => boolean): number | null {
  if (steps < 1 || !isChanged(steps)) return null;
  let low = 1;
  let high = steps;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (isChanged(mid)) high = mid;
    else low = mid + 1;
  }
  return low;
}

/**
 * For price, rent and mortgage rate: the nearest value that lifts the
 * verdict a band, and the nearest that drops it one. A lever is left out
 * when no move inside SENSITIVITY_RANGE changes the rating.
 */
export function findVerdictChanges(assumptions: PropertyAssumptions, basis: ValuationBasis): VerdictChange[] {
  const currentRank = RATING_RANK[assessProperty(assumptions, basis).assessment.rating];
  const changes: VerdictChange[] = [];

  for (const favorable of [1, -1] as const) {
    for (const search of leverSearches(assumptions)) {
      const ratingAt = (index: number): AssessmentRating =>
        assessProperty({ ...assumptions, [search.key]: search.valueAt(index, favorable) }, basis).assessment.rating;
      const step = firstChangedStep(search.steps, (index) =>
        favorable === 1 ? RATING_RANK[ratingAt(index)] > currentRank : RATING_RANK[ratingAt(index)] < currentRank,
      );
      if (step === null) continue;
      changes.push({
        lever: search.lever,
        direction: favorable === 1 ? "improves" : "weakens",
        currentValue: assumptions[search.key],
        thresholdValue: search.valueAt(step, favorable),
        previousValue: step === 1 ? assumptions[search.key] : search.valueAt(step - 1, favorable),
        resultingRating: ratingAt(step),
      });
    }
  }
  return changes;
}

// ---------------------------------------------------------------------------
// What the verdict rests on
// ---------------------------------------------------------------------------

/**
 * The assumptions that can move the rating. The assessment reads only the
 * price-vs-value gap, monthly cash flow, cash-on-cash return, gross yield and
 * debt cover, so the holding period, appreciation, selling costs and living
 * area are not here: they change the exit figures, not the verdict. Guarded
 * by a test that moves every other assumption and expects the same score.
 */
export const VERDICT_ASSUMPTION_KEYS = [
  "homeValue",
  "monthlyRent",
  "interestRatePercent",
  "loanTermYears",
  "downPaymentPercent",
  "vacancyPercent",
  "managementPercent",
  "annualPropertyTaxPercent",
  "annualInsurance",
  "annualMaintenancePercent",
  "annualHoa",
  "closingCostPercent",
  "renovationBudget",
] as const;

export type VerdictAssumptionKey = (typeof VERDICT_ASSUMPTION_KEYS)[number];
export type AssumptionUnit = "currency" | "currency_per_month" | "currency_per_year" | "percent" | "years";
/** "live" = still the figure seeded from the connected property's data; "default" = the untouched starting value. */
export type AssumptionOrigin = "live" | "default" | "entered";

const ASSUMPTION_UNITS: Record<VerdictAssumptionKey, AssumptionUnit> = {
  homeValue: "currency",
  monthlyRent: "currency_per_month",
  interestRatePercent: "percent",
  loanTermYears: "years",
  downPaymentPercent: "percent",
  vacancyPercent: "percent",
  managementPercent: "percent",
  annualPropertyTaxPercent: "percent",
  annualInsurance: "currency_per_year",
  annualMaintenancePercent: "percent",
  annualHoa: "currency_per_year",
  closingCostPercent: "percent",
  renovationBudget: "currency",
};

export interface VerdictAssumption {
  key: VerdictAssumptionKey;
  value: number;
  unit: AssumptionUnit;
  origin: AssumptionOrigin;
}

/** Figures the connected property supplied, when it did. Null or omitted = nothing live for that input. */
export interface LiveAssumptionSeeds {
  homeValue?: number | null;
  monthlyRent?: number | null;
  interestRatePercent?: number | null;
}

/**
 * The inputs behind the verdict, in a fixed order, each marked as live data,
 * an untouched default or the user's own figure. Labels belong to the UI
 * (ASSUMPTION_FIELDS); this only says which inputs and where they came from.
 */
export function listVerdictAssumptions(assumptions: PropertyAssumptions, liveSeeds: LiveAssumptionSeeds = {}): VerdictAssumption[] {
  const seeds: Partial<Record<VerdictAssumptionKey, number | null | undefined>> = liveSeeds;
  return VERDICT_ASSUMPTION_KEYS.map((key) => {
    const value = assumptions[key];
    const seed = seeds[key];
    const origin: AssumptionOrigin =
      seed !== null && seed !== undefined && seed === value ? "live" : value === DEFAULT_ASSUMPTIONS[key] ? "default" : "entered";
    return { key, value, unit: ASSUMPTION_UNITS[key], origin };
  });
}

// ---------------------------------------------------------------------------
// Missing information
//
// Statements about what is absent or unverified in the evidence and the
// assumptions. Every item is derived from a fact already in state; none
// carries a figure of its own.
// ---------------------------------------------------------------------------

export const MIN_COMPARABLES_FOR_ESTIMATE = 3;

/** The part of the valuation evidence these checks read. useValuationEvidence's result satisfies it. */
export interface EvidenceCompleteness {
  status: "sample" | "syncing" | "failed" | "synced";
  askingPrice: number;
  estimatedValue: number | null;
  confidence: number | null;
  rangeLow: number | null;
  rangeHigh: number | null;
  usingRealAvm: boolean;
  compRange: { count: number } | null;
}

export type MissingInformationKey =
  | "no_property"
  | "sync_pending"
  | "sync_failed"
  | "no_estimate"
  | "no_avm"
  | "no_avm_range"
  | "no_avm_confidence"
  | "few_comparables"
  | "asking_price_not_entered"
  | "no_rent"
  | "rent_unverified"
  | "no_vacancy_allowance"
  | "no_management_cost"
  | "no_closing_costs"
  | "no_insurance_cost"
  | "no_property_tax";

export interface MissingInformationItem {
  key: MissingInformationKey;
  label: string;
  whyItMatters: string;
  /** The section where it can be supplied or checked. */
  tab: TabKey;
}

export interface MissingInformationInput {
  evidence: EvidenceCompleteness;
  assumptions: PropertyAssumptions;
  /** The live rent estimate for this address, to check the entered rent against. Null or omitted when there is none. */
  rentEstimate?: number | null;
  /** The home is the user's own, typed in by hand: it has no comparables and no estimate yet. */
  hasOwnFigures?: boolean;
}

const item = (key: MissingInformationKey, tab: TabKey, label: string, whyItMatters: string): MissingInformationItem => ({
  key,
  label,
  whyItMatters,
  tab,
});

function missingPropertyData(evidence: EvidenceCompleteness, hasOwnFigures: boolean): MissingInformationItem[] {
  if (evidence.status === "sample" && hasOwnFigures) {
    return [item("no_property", "properties", "No address connected", "There are no comparables for this home yet, so the price has not been checked against listings nearby.")];
  }
  if (evidence.status === "sample") {
    return [item("no_property", "properties", "No property connected", "Every figure here describes the sample property, not your client's.")];
  }
  if (evidence.status === "syncing") {
    return [item("sync_pending", "properties", "Property data is still loading", "The valuation and comparables for this address have not arrived yet.")];
  }
  if (evidence.status === "failed") {
    return [item("sync_failed", "properties", "Property data could not be loaded", "The valuation and comparables for this address are missing until the update succeeds.")];
  }
  return [];
}

function missingValuationEvidence(evidence: EvidenceCompleteness): MissingInformationItem[] {
  const items: MissingInformationItem[] = [];
  const includedComps = evidence.compRange?.count ?? 0;

  if (evidence.estimatedValue === null) {
    items.push(item("no_estimate", "cma", "No value estimate", "Without one we can't judge the price, so that part of the score is left out."));
  } else if (evidence.status === "synced" && !evidence.usingRealAvm) {
    items.push(item("no_avm", "valuation", "No computer estimate for this address", "The estimate comes only from comparables."));
  }
  if (evidence.usingRealAvm && (evidence.rangeLow === null || evidence.rangeHigh === null)) {
    items.push(item("no_avm_range", "valuation", "Valuation range not returned", "There is a single figure with no low and high to show how far it could be off."));
  }
  if (evidence.usingRealAvm && evidence.confidence === null) {
    items.push(item("no_avm_confidence", "valuation", "Valuation confidence not returned", "We treat the estimate as a rough one, so the best verdict it can get is Investigate."));
  }
  if (includedComps < MIN_COMPARABLES_FOR_ESTIMATE) {
    items.push(
      item(
        "few_comparables",
        "cma",
        `Fewer than ${MIN_COMPARABLES_FOR_ESTIMATE} comparables included`,
        "A range drawn from so few comparables can move a long way when one more is added.",
      ),
    );
  }
  if (evidence.usingRealAvm && evidence.askingPrice === evidence.estimatedValue) {
    items.push(
      item("asking_price_not_entered", "financial", "List price not entered", "The price is still the computer estimate, so price and value will always match."),
    );
  }
  return items;
}

const UNSET_COST_CHECKS: { assumption: VerdictAssumptionKey; key: MissingInformationKey; label: string; whyItMatters: string }[] = [
  { assumption: "vacancyPercent", key: "no_vacancy_allowance", label: "No allowance for empty months", whyItMatters: "Cash flow assumes the property is rented every month of the year." },
  { assumption: "managementPercent", key: "no_management_cost", label: "No management cost", whyItMatters: "Right if the owner will manage it; otherwise there would be less left each month than shown." },
  { assumption: "closingCostPercent", key: "no_closing_costs", label: "No closing costs", whyItMatters: "Cash needed on day one, and the return on it, leave out purchase fees and taxes." },
  { assumption: "annualInsurance", key: "no_insurance_cost", label: "No insurance cost", whyItMatters: "Running costs leave out the insurance premium." },
  { assumption: "annualPropertyTaxPercent", key: "no_property_tax", label: "No property tax", whyItMatters: "Running costs leave out property tax." },
];

function missingAssumptions(assumptions: PropertyAssumptions, rentEstimate: number | null, isRealProperty: boolean): MissingInformationItem[] {
  const items: MissingInformationItem[] = [];
  if (assumptions.monthlyRent <= 0) {
    items.push(item("no_rent", "rental", "No rent entered", "Yield and cash flow cannot be judged without it."));
  } else if (isRealProperty && assumptions.monthlyRent === DEFAULT_ASSUMPTIONS.monthlyRent) {
    const why = rentEstimate !== null ? `RentCast estimates ${dollars(rentEstimate)} a month for this address.` : "It was not set for this address.";
    items.push(item("rent_unverified", "rental", "Rent is still the starting figure", why));
  } else if (rentEstimate === null) {
    items.push(item("rent_unverified", "rental", "Rent has not been checked", "There is no rent estimate for this address to compare it with."));
  }
  for (const check of UNSET_COST_CHECKS) {
    if (assumptions[check.assumption] <= 0) items.push(item(check.key, "financial", check.label, check.whyItMatters));
  }
  return items;
}

/** What is absent or unverified, most fundamental first: the property itself, then the valuation, then the inputs. */
export function listMissingInformation(input: MissingInformationInput): MissingInformationItem[] {
  return [
    ...missingPropertyData(input.evidence, input.hasOwnFigures ?? false),
    ...missingValuationEvidence(input.evidence),
    ...missingAssumptions(input.assumptions, input.rentEstimate ?? null, input.evidence.status !== "sample"),
  ];
}

// ---------------------------------------------------------------------------
// Suggested next action
// ---------------------------------------------------------------------------

export type NextActionKind =
  | "connect_property"
  | "use_own_figures"
  | "wait_for_sync"
  | "retry_sync"
  | "check_valuation"
  | "negotiate_price"
  | "verify_rent"
  | "review_financing"
  | "stress_test"
  | "fill_gap"
  | "review_assumptions";

/** What the button beside each suggestion says. */
export const NEXT_ACTION_LABEL: Record<NextActionKind, string> = {
  connect_property: "Connect a property",
  use_own_figures: "Enter a property's figures",
  wait_for_sync: "See update status",
  retry_sync: "Open All properties",
  check_valuation: "Check the valuation",
  negotiate_price: "Try another price",
  verify_rent: "Check the rent",
  review_financing: "Review the financing",
  stress_test: "Try a bad year",
  fill_gap: "Fill this in",
  review_assumptions: "Review the inputs",
};

export interface NextAction {
  kind: NextActionKind;
  /** Ready-to-print sentence. Any figure in it comes from `change`, or from the user's own cash flow. */
  text: string;
  /** The section to open. Always an existing TabKey. */
  tab: TabKey;
  /** The sensitivity result the suggestion is built on, when there is one. */
  change: VerdictChange | null;
}

export interface OwnFigures {
  monthlyCashFlow: number;
  /** Which of the two the user has not entered. The cash flow then says nothing about this home. */
  missing?: readonly StartingFigure[];
}

export interface NextActionInput {
  assessment: InvestmentAssessment;
  changes: VerdictChange[];
  missing: MissingInformationItem[];
  status: EvidenceCompleteness["status"];
  /** Set for a home kept in this browser: its figures are the user's, but the comparables around it are samples. */
  ownFigures?: OwnFigures;
  /** False while addresses cannot be looked up; the sample then does not ask for one. */
  canConnect?: boolean;
}

const RATING_LABEL = VERDICT_WORD;

// Same output as formatCurrency in components/dashboard/ui.tsx, which a lib module cannot import.
const dollars = (value: number): string => value.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

const STATUS_ACTIONS: Partial<Record<EvidenceCompleteness["status"], NextAction>> = {
  sample: {
    kind: "connect_property",
    text: "Connect the property's address. This verdict describes the sample property.",
    tab: "properties",
    change: null,
  },
  syncing: {
    kind: "wait_for_sync",
    text: "Wait for the property data to finish loading before relying on this verdict.",
    tab: "properties",
    change: null,
  },
  failed: {
    kind: "retry_sync",
    text: "This property's valuation and comparables could not be loaded, so the verdict uses only the figures entered. Treat it as a first look.",
    tab: "properties",
    change: null,
  },
};

/**
 * The step for a home on the user's own figures. It has no comparables, so
 * nothing here rests on its value: only the cash flow, which is the user's
 * own arithmetic.
 */
function ownFiguresAction({ monthlyCashFlow, missing = [] }: OwnFigures): NextAction {
  if (missing.length > 0) {
    const text = missing.length > 1
      ? "Enter this property's price and rent. Both are still the model's starting figures."
      : `Enter this property's ${missing[0]}. It is still the model's starting figure.`;
    return { kind: "review_assumptions", text, tab: "financial", change: null };
  }
  const monthly = Math.round(monthlyCashFlow);
  const limit = "There are no comparables for this home yet, so the price has not been checked against listings nearby.";
  if (monthly < 0) {
    return { kind: "review_assumptions", text: `Review the rent and costs. At the figures entered, the property runs ${dollars(-monthly)} short each month. ${limit}`, tab: "financial", change: null };
  }
  const reading = monthly === 0 ? "At the figures entered, the rent just covers the monthly costs." : `At the figures entered, ${dollars(monthly)} a month is left after costs.`;
  return { kind: "stress_test", text: `Try a bad year. ${reading} ${limit}`, tab: "simulator", change: null };
}

function improvingActions(changes: VerdictChange[]): NextAction | null {
  const improving = (lever: VerdictLever) => changes.find((c) => c.lever === lever && c.direction === "improves") ?? null;
  const price = improving("price");
  if (price) {
    const gap = price.currentValue - price.thresholdValue;
    return {
      kind: "negotiate_price",
      text: `Negotiate the price. It reads as ${RATING_LABEL[price.resultingRating]} at ${dollars(price.thresholdValue)} or less, ${dollars(gap)} below the price used here.`,
      tab: "financial",
      change: price,
    };
  }
  const rent = improving("rent");
  if (rent) {
    return {
      kind: "verify_rent",
      text: `Check whether ${dollars(rent.thresholdValue)} a month is achievable. At that rent it reads as ${RATING_LABEL[rent.resultingRating]}.`,
      tab: "rental",
      change: rent,
    };
  }
  const rate = improving("rate");
  if (rate) {
    return {
      kind: "review_financing",
      text: `Compare mortgage offers. At ${rate.thresholdValue}% or lower it reads as ${RATING_LABEL[rate.resultingRating]}.`,
      tab: "financial",
      change: rate,
    };
  }
  return null;
}

function nearestWeakening(changes: VerdictChange[]): VerdictChange | null {
  const relativeMove = (c: VerdictChange) => (c.currentValue === 0 ? Number.POSITIVE_INFINITY : Math.abs(c.thresholdValue - c.currentValue) / Math.abs(c.currentValue));
  return changes
    .filter((c) => c.direction === "weakens")
    .reduce<VerdictChange | null>((nearest, c) => (nearest === null || relativeMove(c) < relativeMove(nearest) ? c : nearest), null);
}

const SAMPLE_WITHOUT_ADDRESSES: NextAction = {
  kind: "use_own_figures",
  text: "Enter the property's figures. This verdict describes the sample property.",
  tab: "properties",
  change: null,
};

/**
 * One next step, chosen from the verdict and what would change it. Priority:
 * get real data (or, on the user's own figures, act on their cash flow); then firm up a valuation too thin to support a Buy; then,
 * for Hold or Avoid, the nearest change that lifts the rating (price first,
 * being the lever a buyer controls); for Buy, test how far it holds; then
 * the first gap in the information; otherwise review the assumptions.
 */
export function suggestNextAction(input: NextActionInput): NextAction {
  if (input.status === "sample" && input.ownFigures) return ownFiguresAction(input.ownFigures);
  if (input.status === "sample" && input.canConnect === false) return SAMPLE_WITHOUT_ADDRESSES;
  const statusAction = STATUS_ACTIONS[input.status];
  if (statusAction) return statusAction;

  const { assessment, changes, missing } = input;
  if (assessment.isCapped || assessment.reliability === "low") {
    const reason = assessment.capReason ?? "There is little evidence for the property's value behind this verdict.";
    return { kind: "check_valuation", text: `Check the comparables. ${reason}`, tab: "valuation", change: null };
  }
  if (assessment.rating !== "buy") {
    const improving = improvingActions(changes);
    if (improving) return improving;
  } else {
    return {
      kind: "stress_test",
      text: "Try a bad year. See what happens if rent, costs or growth turn out worse.",
      tab: "simulator",
      change: nearestWeakening(changes),
    };
  }
  if (missing.length > 0) {
    return { kind: "fill_gap", text: `Fill the gap: ${missing[0].label.toLowerCase()}. ${missing[0].whyItMatters}`, tab: missing[0].tab, change: null };
  }
  return {
    kind: "review_assumptions",
    text: "Check the figures. No realistic price, rent or mortgage rate changes this verdict.",
    tab: "financial",
    change: null,
  };
}
