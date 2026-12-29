/**
 * lib/scenarioCompare.ts
 *
 * Named scenarios side by side. A scenario is a snapshot of the shared
 * PropertyAssumptions; its outcome is read off the calculators the rest of
 * the workspace already uses (calculateInvestmentScenario,
 * calculateYieldMetrics, calculateAcquisitionCosts -- the same calls
 * assessProperty makes). There are NO formulas here: the only arithmetic is
 * subtracting one scenario's existing output from another's, so a scenario
 * built from the live assumptions always equals the figures shown elsewhere.
 *
 * Saved scenarios belong to one property. Use scenarioStorageSlot so a set
 * saved against the sample property is never shown against a connected one.
 */

import {
  DEFAULT_ASSUMPTIONS,
  calculateInvestmentScenario,
  toFinancingInputs,
  toInvestmentScenarioInputs,
  type PropertyAssumptions,
  type ScenarioInputs,
} from "./premiumTypes";
import { calculateAcquisitionCosts, calculateYieldMetrics } from "./workspaceAnalytics";
import { estimateAnnualReturnPercent } from "./capitalReturn";

/** Saved scenarios allowed next to the live model: enough to compare, few enough to read. */
export const MAX_SCENARIOS = 3;
export const MAX_SCENARIO_NAME_LENGTH = 40;
export const SAMPLE_SCENARIO_SLOT = "sample";

export type AssumptionKey = keyof PropertyAssumptions;

export interface NamedScenario {
  id: string;
  name: string;
  assumptions: PropertyAssumptions;
  /** ISO time it was saved. Scenarios saved before this was recorded have none. */
  savedAt?: string;
}

export const ASSUMPTION_KEYS = Object.keys(DEFAULT_ASSUMPTIONS) as AssumptionKey[];

export const ASSUMPTION_LABEL: Record<AssumptionKey, string> = {
  homeValue: "Purchase price",
  livingAreaSqft: "Living area (sq ft)",
  monthlyRent: "Monthly rent",
  interestRatePercent: "Mortgage rate",
  loanTermYears: "Loan term (years)",
  downPaymentPercent: "Down payment",
  annualHoa: "HOA per year",
  annualInsurance: "Insurance per year",
  annualMaintenancePercent: "Maintenance per year",
  annualPropertyTaxPercent: "Property tax per year",
  annualAppreciationPercent: "Home price growth per year",
  holdingYears: "Expected time in the home (years)",
  sellingCostPercent: "Selling costs",
  renovationBudget: "Renovation budget",
  vacancyPercent: "Rent lost to empty months",
  managementPercent: "Management fee",
  closingCostPercent: "Closing costs",
  annualRentGrowthPercent: "Rent growth per year",
  annualCostInflationPercent: "Cost inflation per year",
};

// ---------------------------------------------------------------------------
// Outcome
// ---------------------------------------------------------------------------

export interface ScenarioOutcome {
  monthlyCashFlow: number;
  /** Down payment + closing costs + renovation, paid in cash at purchase. */
  totalCashInvested: number;
  /** Cash-on-cash return: a year's rental cash flow over the cash invested. The engine's existing annual return figure. Null when no cash is invested. */
  expectedAnnualReturnPercent: number | null;
  /** Projected value less the remaining loan at the end of the holding period. */
  equityAtEndOfHold: number;
  /** Net profit at the end of the hold: sale proceeds after costs, plus cash flow, minus cash invested. */
  projectedOutcome: number;
  /** projectedOutcome over the cash invested -- for the whole holding period, not per year. Null when no cash is invested. */
  totalReturnPercent: number | null;
  projectedValueAtExit: number;
  netSaleProceedsAtExit: number;
  /** Years of rental cash flow needed to recoup the cash invested; null when cash flow never does. */
  breakevenYears: number | null;
  grossYieldPercent: number;
  /** Null when there is no mortgage. */
  dscr: number | null;
}

/** The outcome of one set of assumptions, from the existing calculators only. */
export function computeScenarioOutcome(assumptions: PropertyAssumptions): ScenarioOutcome {
  const scenario = calculateInvestmentScenario(toInvestmentScenarioInputs(assumptions));
  const acquisition = calculateAcquisitionCosts({
    purchasePrice: assumptions.homeValue,
    downPaymentPercent: assumptions.downPaymentPercent,
    closingCostPercent: assumptions.closingCostPercent,
    renovationBudget: assumptions.renovationBudget,
  });
  const yields = calculateYieldMetrics(toFinancingInputs(assumptions), acquisition.totalAcquisitionCost);
  return {
    monthlyCashFlow: scenario.monthlyCashFlow,
    totalCashInvested: scenario.totalCashInvested,
    expectedAnnualReturnPercent: estimateAnnualReturnPercent(scenario),
    equityAtEndOfHold: scenario.totalEquityAtExit,
    projectedOutcome: scenario.netProfit,
    totalReturnPercent: scenario.roiPercent,
    projectedValueAtExit: scenario.projectedValueAtExit,
    netSaleProceedsAtExit: scenario.netSaleProceedsAtExit,
    breakevenYears: scenario.breakevenYears,
    grossYieldPercent: yields.grossYieldPercent,
    dscr: yields.dscr,
  };
}

export type ScenarioMetricKey = keyof ScenarioOutcome;
export type ScenarioMetricUnit = "currency" | "currencyPerMonth" | "percent" | "years" | "ratio";

export interface ScenarioMetric {
  key: ScenarioMetricKey;
  label: string;
  unit: ScenarioMetricUnit;
  higherIsBetter: boolean;
  /** The five figures every comparison leads with. */
  isHeadline: boolean;
}

export const SCENARIO_METRICS: ScenarioMetric[] = [
  { key: "monthlyCashFlow", label: "Monthly cash flow", unit: "currencyPerMonth", higherIsBetter: true, isHeadline: true },
  { key: "totalCashInvested", label: "Total cash invested", unit: "currency", higherIsBetter: false, isHeadline: true },
  { key: "expectedAnnualReturnPercent", label: "Cash-on-cash return", unit: "percent", higherIsBetter: true, isHeadline: true },
  { key: "equityAtEndOfHold", label: "Equity at sale", unit: "currency", higherIsBetter: true, isHeadline: true },
  { key: "projectedOutcome", label: "Projected profit", unit: "currency", higherIsBetter: true, isHeadline: true },
  { key: "totalReturnPercent", label: "Total return at sale", unit: "percent", higherIsBetter: true, isHeadline: false },
  { key: "projectedValueAtExit", label: "Projected value at sale", unit: "currency", higherIsBetter: true, isHeadline: false },
  { key: "netSaleProceedsAtExit", label: "Net sale proceeds", unit: "currency", higherIsBetter: true, isHeadline: false },
  { key: "breakevenYears", label: "Payback from rent", unit: "years", higherIsBetter: false, isHeadline: false },
  { key: "grossYieldPercent", label: "Gross yield", unit: "percent", higherIsBetter: true, isHeadline: false },
  { key: "dscr", label: "DSCR", unit: "ratio", higherIsBetter: true, isHeadline: false },
];

// ---------------------------------------------------------------------------
// Differences
// ---------------------------------------------------------------------------

export type DiffDirection = "up" | "down" | "same" | "unknown";

export interface ScenarioMetricDiff extends ScenarioMetric {
  base: number | null;
  other: number | null;
  /** other - base; null when either side has no figure. */
  delta: number | null;
  direction: DiffDirection;
  /** Null when unchanged or when either side has no figure. */
  isBetter: boolean | null;
}

/** Differences smaller than this are rounding noise, not a change. */
const SAME_TOLERANCE = 1e-9;

function diffMetric(metric: ScenarioMetric, base: number | null, other: number | null): ScenarioMetricDiff {
  if (base === null || other === null) {
    const bothAbsent = base === null && other === null;
    return { ...metric, base, other, delta: null, direction: bothAbsent ? "same" : "unknown", isBetter: null };
  }
  const delta = other - base;
  if (Math.abs(delta) < SAME_TOLERANCE) return { ...metric, base, other, delta: 0, direction: "same", isBetter: null };
  const isUp = delta > 0;
  return { ...metric, base, other, delta, direction: isUp ? "up" : "down", isBetter: isUp === metric.higherIsBetter };
}

/** Every metric of `other` against `base`, in SCENARIO_METRICS order. */
export function diffScenarios(base: ScenarioOutcome, other: ScenarioOutcome): ScenarioMetricDiff[] {
  return SCENARIO_METRICS.map((metric) => diffMetric(metric, base[metric.key], other[metric.key]));
}

export interface AssumptionDiff {
  key: AssumptionKey;
  label: string;
  from: number;
  to: number;
}

/** Only the inputs that differ between two scenarios. */
export function diffAssumptions(base: PropertyAssumptions, other: PropertyAssumptions): AssumptionDiff[] {
  return ASSUMPTION_KEYS.filter((key) => Math.abs(other[key] - base[key]) >= SAME_TOLERANCE).map((key) => ({
    key,
    label: ASSUMPTION_LABEL[key],
    from: base[key],
    to: other[key],
  }));
}

export interface ScenarioColumn {
  id: string;
  name: string;
  outcome: ScenarioOutcome;
  /** Against the first column. Empty for the first column itself. */
  diffs: ScenarioMetricDiff[];
  changedInputs: AssumptionDiff[];
}

export const LIVE_SCENARIO_ID = "live";
export const LIVE_SCENARIO_NAME = "Current figures";

/** The live assumptions as the first column, then each saved scenario compared against it. */
export function buildScenarioComparison(current: PropertyAssumptions, saved: NamedScenario[]): ScenarioColumn[] {
  const baseOutcome = computeScenarioOutcome(current);
  const live: ScenarioColumn = { id: LIVE_SCENARIO_ID, name: LIVE_SCENARIO_NAME, outcome: baseOutcome, diffs: [], changedInputs: [] };
  const others = saved.slice(0, MAX_SCENARIOS).map((scenario) => {
    const outcome = computeScenarioOutcome(scenario.assumptions);
    return {
      id: scenario.id,
      name: scenario.name,
      outcome,
      diffs: diffScenarios(baseOutcome, outcome),
      changedInputs: diffAssumptions(current, scenario.assumptions),
    };
  });
  return [live, ...others];
}

// ---------------------------------------------------------------------------
// Where each number comes from
// ---------------------------------------------------------------------------

export type InputProvenance = "market data" | "model estimate" | "your assumption";

export const PROVENANCE_DESCRIPTION: Record<InputProvenance, string> = {
  "market data": "From the connected property's live data.",
  "model estimate": "A starting figure we filled in. You have not changed it yet.",
  "your assumption": "A number you set.",
};

/** Every outcome figure is calculated from the inputs, whatever their source. */
export const OUTCOME_PROVENANCE: InputProvenance = "model estimate";

export interface ProvenanceContext {
  /** True only for a connected property whose data has synced. Sample data never counts. */
  isSynced: boolean;
  marketValue: number | null;
  marketRatePercent: number | null;
  /** The rent estimated for the property, when one has come in. */
  monthlyRent?: number | null;
  livingAreaSqft: number | null;
}

function marketFigure(key: AssumptionKey, context: ProvenanceContext): number | null {
  if (!context.isSynced) return null;
  if (key === "homeValue") return context.marketValue;
  if (key === "interestRatePercent") return context.marketRatePercent;
  if (key === "monthlyRent") return context.monthlyRent ?? null;
  if (key === "livingAreaSqft") return context.livingAreaSqft;
  return null;
}

/**
 * "market data" only while the value still equals the synced figure it was
 * seeded from; "model estimate" while it still equals the model's default;
 * otherwise it is the user's own number.
 */
export function classifyAssumption(key: AssumptionKey, value: number, context: ProvenanceContext): InputProvenance {
  const market = marketFigure(key, context);
  if (market !== null && Math.abs(value - market) < SAME_TOLERANCE) return "market data";
  if (Math.abs(value - DEFAULT_ASSUMPTIONS[key]) < SAME_TOLERANCE) return "model estimate";
  return "your assumption";
}

export function classifyAssumptions(assumptions: PropertyAssumptions, context: ProvenanceContext): Record<AssumptionKey, InputProvenance> {
  return ASSUMPTION_KEYS.reduce(
    (result, key) => ({ ...result, [key]: classifyAssumption(key, assumptions[key], context) }),
    {} as Record<AssumptionKey, InputProvenance>,
  );
}

// ---------------------------------------------------------------------------
// The saved list
// ---------------------------------------------------------------------------

export type ScenarioNameError = "empty" | "too_long" | "duplicate";
export type ScenarioAddError = ScenarioNameError | "limit";

export const SCENARIO_ERROR_COPY: Record<ScenarioAddError, string> = {
  empty: "Give the scenario a name.",
  too_long: `Keep the name to ${MAX_SCENARIO_NAME_LENGTH} characters or fewer.`,
  duplicate: "Another scenario already has that name.",
  limit: `You can keep ${MAX_SCENARIOS} scenarios. Remove one to save another.`,
};

function normaliseName(name: string): string {
  return name.trim().replace(/\s+/g, " ");
}

/** Why a name cannot be used, or null when it can. `exceptId` skips the scenario being renamed. */
export function scenarioNameError(scenarios: NamedScenario[], name: string, exceptId?: string): ScenarioNameError | null {
  const cleaned = normaliseName(name);
  if (cleaned.length === 0) return "empty";
  if (cleaned.length > MAX_SCENARIO_NAME_LENGTH) return "too_long";
  const lowered = cleaned.toLowerCase();
  const isTaken = scenarios.some((scenario) => scenario.id !== exceptId && scenario.name.toLowerCase() === lowered);
  return isTaken ? "duplicate" : null;
}

/** Why a scenario cannot be added, or null when it can. Check this first to show the reason. */
export function scenarioAddError(scenarios: NamedScenario[], name: string): ScenarioAddError | null {
  if (scenarios.length >= MAX_SCENARIOS) return "limit";
  return scenarioNameError(scenarios, name);
}

/** "scenario-N", one past the highest N in use, so ids stay unique without a clock or random source. */
export function nextScenarioId(scenarios: NamedScenario[]): string {
  const highest = scenarios.reduce((max, scenario) => {
    const match = /^scenario-(\d+)$/.exec(scenario.id);
    return match ? Math.max(max, Number(match[1])) : max;
  }, 0);
  return `scenario-${highest + 1}`;
}

/**
 * A new list with the snapshot appended. Returns the list unchanged (as a
 * new array) when scenarioAddError reports a problem.
 */
export function addScenario(scenarios: NamedScenario[], name: string, assumptions: PropertyAssumptions, savedAt?: string): NamedScenario[] {
  if (scenarioAddError(scenarios, name) !== null) return scenarios.slice();
  const added: NamedScenario = { id: nextScenarioId(scenarios), name: normaliseName(name), assumptions: { ...assumptions }, ...(savedAt === undefined ? {} : { savedAt }) };
  return [...scenarios, added];
}

/** A new list with one scenario renamed. Unchanged when the id is unknown or the name is not usable. */
export function renameScenario(scenarios: NamedScenario[], id: string, name: string): NamedScenario[] {
  if (scenarioNameError(scenarios, name, id) !== null) return scenarios.slice();
  return scenarios.map((scenario) => (scenario.id === id ? { ...scenario, name: normaliseName(name) } : scenario));
}

export function removeScenario(scenarios: NamedScenario[], id: string): NamedScenario[] {
  return scenarios.filter((scenario) => scenario.id !== id);
}

/** The storage slot for a property's scenarios; the sample property has its own. */
export function scenarioStorageSlot(propertyId: string | null | undefined): string {
  return propertyId ? `property:${propertyId}` : SAMPLE_SCENARIO_SLOT;
}

/** Inputs added after scenarios could first be saved. A scenario saved without one keeps loading, with the default (0). */
const LATER_ASSUMPTION_KEYS: AssumptionKey[] = ["annualRentGrowthPercent", "annualCostInflationPercent"];

function parseAssumptions(raw: unknown): PropertyAssumptions | null {
  if (typeof raw !== "object" || raw === null) return null;
  const saved = raw as Record<string, unknown>;
  const record = LATER_ASSUMPTION_KEYS.reduce<Record<string, unknown>>(
    (filled, key) => (filled[key] === undefined ? { ...filled, [key]: DEFAULT_ASSUMPTIONS[key] } : filled),
    saved,
  );
  const isComplete = ASSUMPTION_KEYS.every((key) => typeof record[key] === "number" && Number.isFinite(record[key] as number));
  if (!isComplete) return null;
  return ASSUMPTION_KEYS.reduce((result, key) => ({ ...result, [key]: record[key] as number }), {} as PropertyAssumptions);
}

/** Reads a stored list defensively: anything malformed, duplicated or over the limit is dropped. */
export function parseSavedScenarios(raw: unknown): NamedScenario[] {
  if (!Array.isArray(raw)) return [];
  return raw.reduce((kept: NamedScenario[], entry: unknown) => {
    if (kept.length >= MAX_SCENARIOS || typeof entry !== "object" || entry === null) return kept;
    const record = entry as Record<string, unknown>;
    const assumptions = parseAssumptions(record.assumptions);
    if (typeof record.id !== "string" || typeof record.name !== "string" || assumptions === null) return kept;
    const isRepeat = kept.some((scenario) => scenario.id === record.id);
    if (isRepeat || scenarioNameError(kept, record.name) !== null) return kept;
    const savedAt = typeof record.savedAt === "string" && !Number.isNaN(Date.parse(record.savedAt)) ? { savedAt: record.savedAt } : {};
    return [...kept, { id: record.id, name: normaliseName(record.name), assumptions, ...savedAt }];
  }, []);
}

// ---------------------------------------------------------------------------
// The what-if sliders, restated as assumptions
// ---------------------------------------------------------------------------

const FULL_OCCUPANCY_PERCENT = 100;

/**
 * Re-expresses the What-if sliders (ScenarioInputs) as a full set of
 * assumptions so they can be run through the same engine and saved as a
 * scenario. A mapping, not a model: the occupancy slider can
 * raise the vacancy assumption but never lower it, so a stress test is never
 * kinder than the model it tests.
 */
export function stressToAssumptions(base: PropertyAssumptions, stress: ScenarioInputs): PropertyAssumptions {
  const occupancy = Math.min(FULL_OCCUPANCY_PERCENT, Math.max(0, stress.occupancyRatePercent));
  return {
    ...base,
    interestRatePercent: Math.max(0, base.interestRatePercent + stress.interestRateDeltaPercent),
    monthlyRent: base.monthlyRent * (1 + stress.marketAdjustmentPercent / 100),
    vacancyPercent: Math.max(base.vacancyPercent, FULL_OCCUPANCY_PERCENT - occupancy),
    holdingYears: Math.max(0, stress.holdingPeriodYears),
  };
}

// ---------------------------------------------------------------------------
// Display
// ---------------------------------------------------------------------------

export const NO_FIGURE = "—";
const MINUS = "−";
/** Made once: making one takes far longer than using it. */
const WHOLE_DOLLARS = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const ONE_DECIMAL = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });

function currency(value: number): string {
  return WHOLE_DOLLARS.format(Math.abs(value));
}

function magnitude(unit: ScenarioMetricUnit, value: number): string {
  const abs = Math.abs(value);
  if (unit === "currency") return currency(abs);
  if (unit === "currencyPerMonth") return `${currency(abs)}/mo`;
  if (unit === "percent") return `${abs.toFixed(1)}%`;
  if (unit === "years") return `${abs.toFixed(1)} yrs`;
  return `${abs.toFixed(2)}x`;
}

/** A metric value for display, with a true minus sign; "—" when there is no figure. */
export function formatMetricValue(unit: ScenarioMetricUnit, value: number | null): string {
  if (value === null || !Number.isFinite(value)) return NO_FIGURE;
  return `${value < 0 ? MINUS : ""}${magnitude(unit, value)}`;
}

/** A signed difference ("+$120/mo", "−1.4 pts"); "no change" at zero and "—" when unknown. */
export function formatMetricDelta(unit: ScenarioMetricUnit, delta: number | null): string {
  if (delta === null || !Number.isFinite(delta)) return NO_FIGURE;
  if (Math.abs(delta) < SAME_TOLERANCE) return "no change";
  const sign = delta > 0 ? "+" : MINUS;
  // A difference between two percentages is in points, not percent.
  return unit === "percent" ? `${sign}${Math.abs(delta).toFixed(1)} pts` : `${sign}${magnitude(unit, delta)}`;
}

const PERCENT_KEYS: AssumptionKey[] = [
  "interestRatePercent",
  "downPaymentPercent",
  "annualMaintenancePercent",
  "annualPropertyTaxPercent",
  "annualAppreciationPercent",
  "sellingCostPercent",
  "vacancyPercent",
  "managementPercent",
  "closingCostPercent",
  "annualRentGrowthPercent",
  "annualCostInflationPercent",
];
const CURRENCY_KEYS: AssumptionKey[] = ["homeValue", "monthlyRent", "annualHoa", "annualInsurance", "renovationBudget"];

/** An input's value for display, in its own unit: "6.50%", "$2,400", "30". */
export function formatAssumption(key: AssumptionKey, value: number): string {
  if (!Number.isFinite(value)) return NO_FIGURE;
  if (PERCENT_KEYS.indexOf(key) >= 0) return `${value < 0 ? MINUS : ""}${Math.abs(value).toFixed(2)}%`;
  if (CURRENCY_KEYS.indexOf(key) >= 0) return formatMetricValue("currency", value);
  return ONE_DECIMAL.format(value);
}

// ---------------------------------------------------------------------------
// Storage: one map in this browser, a list of scenarios per property
// ---------------------------------------------------------------------------

export const SCENARIOS_STORAGE_KEY = "evalative.dashboard.scenarios.v1";

function readScenarioMap(store: Pick<Storage, "getItem">): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(store.getItem(SCENARIOS_STORAGE_KEY) ?? "{}");
    return typeof parsed === "object" && parsed !== null && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : {};
  } catch {
    // Storage blocked or not JSON: there is nothing saved to show.
    return {};
  }
}

/** The scenarios saved for one property; null is the sample property. */
export function readScenarios(store: Pick<Storage, "getItem">, propertyId: string | null): NamedScenario[] {
  return parseSavedScenarios(readScenarioMap(store)[scenarioStorageSlot(propertyId)]);
}

/** Saves one property's list, leaving the others alone. False when the browser refused the write. */
export function writeScenarios(store: Pick<Storage, "getItem" | "setItem">, propertyId: string | null, scenarios: NamedScenario[]): boolean {
  try {
    const next = { ...readScenarioMap(store), [scenarioStorageSlot(propertyId)]: scenarios };
    store.setItem(SCENARIOS_STORAGE_KEY, JSON.stringify(next));
    return true;
  } catch {
    return false;
  }
}

/** Removes one property's list, leaving the others and the sample's alone. False without an id or when the browser refused. */
export function clearScenarios(store: Pick<Storage, "getItem" | "setItem">, propertyId: string): boolean {
  if (propertyId === "") return false;
  const saved = readScenarioMap(store);
  const slot = scenarioStorageSlot(propertyId);
  if (!Object.prototype.hasOwnProperty.call(saved, slot)) return true;
  try {
    store.setItem(SCENARIOS_STORAGE_KEY, JSON.stringify(Object.fromEntries(Object.entries(saved).filter(([key]) => key !== slot))));
    return true;
  } catch {
    return false;
  }
}
