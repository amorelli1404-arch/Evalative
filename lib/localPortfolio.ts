/**
 * lib/localPortfolio.ts
 *
 * Properties the user saves in this browser, so several can be analyzed and
 * compared before an account stores them. A saved property is a name, an
 * optional location and a snapshot of the workspace's figures
 * (PropertyAssumptions) -- the user's own numbers, never market data.
 *
 * Every figure in a row comes from the calculators the rest of the
 * workspace uses (calculateFinancing, calculateInvestmentScenario,
 * calculateYieldMetrics, calculateAcquisitionCosts), so opening a saved
 * property shows exactly the figures its row showed. Rows are shaped as
 * lib/propertyComparison.ts's ComparisonRow, so ranking and "who leads on
 * what" are that module's rules, not a second copy.
 *
 * Ids start with "local-": they are never sent to the backend.
 */

import { ASSUMPTION_KEYS, parseStoredAssumptions, type AssumptionParseOptions } from "./assumptionStorage";
import { MAX_KEPT } from "./keptLimit";
import { calculateFinancing, calculateInvestmentScenario, toFinancingInputs, toInvestmentScenarioInputs, type PropertyAssumptions } from "./premiumTypes";
import type { ComparisonRow } from "./propertyComparison";
import { calculateAcquisitionCosts, calculateYieldMetrics } from "./workspaceAnalytics";

export const LOCAL_ID_PREFIX = "local-";
export const LOCAL_PORTFOLIO_KEY = "evalative.local.properties.v1";
/** One list per account. Without an account it is the browser's guest; a list under the plain name is from before (lib/agency/ownLists.ts). */
export const localPortfolioKey = (accountId: string | null): string => `${LOCAL_PORTFOLIO_KEY}:${encodeURIComponent(accountId ?? "guest")}`;
/** How many typed-in properties one browser keeps, and how many an agency does. */
export const MAX_LOCAL_PROPERTIES = 500;
export const MAX_AGENCY_PROPERTIES = 10_000;
export const MAX_NAME_LENGTH = 60;
export const MAX_LOCATION_LENGTH = 80;
/** Shown wherever a row's status is printed: these are the user's figures, not synced data. */
export const LOCAL_STATUS = "your figures";

export interface LocalProperty {
  id: string;
  name: string;
  /** City and state, a ZIP, or anything that helps tell homes apart. May be empty. */
  location: string;
  assumptions: PropertyAssumptions;
  /** ISO time of the last save. */
  savedAt: string;
}

export function isLocalId(id: string | null | undefined): boolean {
  return typeof id === "string" && id.indexOf(LOCAL_ID_PREFIX) === 0;
}

const tidy = (text: string, max: number): string => text.replace(/\s+/g, " ").trim().slice(0, max);

export type SaveError = "name_missing" | "name_taken" | "list_full";

/** Said when the list holds as many as it can. */
export const fullListText = (most: number): string => `You can keep up to ${most.toLocaleString("en-US")} typed-in properties. Remove one to add another.`;

export function saveErrorText(error: SaveError, most: number = MAX_LOCAL_PROPERTIES): string {
  if (error === "list_full") return fullListText(most);
  return error === "name_missing" ? "Give the property a name, such as its street address." : "You already have a saved property with that name.";
}

/** Why a new property cannot be added under this name, or null. Names are compared without case. */
export function saveError(list: readonly LocalProperty[], name: string, most: number = MAX_LOCAL_PROPERTIES): SaveError | null {
  const clean = tidy(name, MAX_NAME_LENGTH);
  if (clean === "") return "name_missing";
  if (list.some((property) => property.name.toLowerCase() === clean.toLowerCase())) return "name_taken";
  if (list.length >= most) return "list_full";
  return null;
}

/** The list with a new property at the end. Call saveError first; an invalid add returns the list unchanged. */
export function addLocalProperty(
  list: readonly LocalProperty[],
  input: { name: string; location?: string; assumptions: PropertyAssumptions },
  now: Date,
  idSeed: string,
  most: number = MAX_LOCAL_PROPERTIES,
): LocalProperty[] {
  if (saveError(list, input.name, most) !== null) return [...list];
  return [
    ...list,
    {
      id: `${LOCAL_ID_PREFIX}${idSeed}`,
      name: tidy(input.name, MAX_NAME_LENGTH),
      location: tidy(input.location ?? "", MAX_LOCATION_LENGTH),
      assumptions: { ...input.assumptions },
      savedAt: now.toISOString(),
    },
  ];
}

/** Replaces one property's figures with the workspace's current ones. */
export function updateLocalProperty(list: readonly LocalProperty[], id: string, assumptions: PropertyAssumptions, now: Date): LocalProperty[] {
  return list.map((property) => (property.id === id ? { ...property, assumptions: { ...assumptions }, savedAt: now.toISOString() } : property));
}

export function removeLocalProperty(list: readonly LocalProperty[], id: string): LocalProperty[] {
  return list.filter((property) => property.id !== id);
}

/** True when the workspace's figures are exactly the ones saved for this property. */
export function matchesSaved(property: LocalProperty, assumptions: PropertyAssumptions): boolean {
  // Figure by figure, to stop at the first that differs: this is asked of every home at once.
  return ASSUMPTION_KEYS.every((key) => property.assumptions[key] === assumptions[key] || JSON.stringify(property.assumptions[key]) === JSON.stringify(assumptions[key]));
}

// ---------------------------------------------------------------------------
// Figures
// ---------------------------------------------------------------------------

export interface LocalPortfolioRow extends ComparisonRow {
  location: string;
  savedAt: string;
  loanBalance: number;
  /** Net operating income / price. Null without a price. */
  capRatePercent: number | null;
  /** Year-one cash flow / cash put in. Null when no cash is put in. */
  cashOnCashPercent: number | null;
  /** Deposit + closing costs + renovation. */
  capitalRequired: number;
}

export function localRow(property: LocalProperty): LocalPortfolioRow {
  const a = property.assumptions;
  const financingInputs = toFinancingInputs(a);
  const financing = calculateFinancing(financingInputs);
  const scenario = calculateInvestmentScenario(toInvestmentScenarioInputs(a));
  const acquisition = calculateAcquisitionCosts({
    purchasePrice: a.homeValue,
    downPaymentPercent: a.downPaymentPercent,
    closingCostPercent: a.closingCostPercent,
    renovationBudget: a.renovationBudget,
  });
  const yields = calculateYieldMetrics(financingInputs, acquisition.totalAcquisitionCost);
  const hasPrice = a.homeValue > 0;
  const sqft = a.livingAreaSqft > 0 ? a.livingAreaSqft : null;
  return {
    id: property.id,
    address: property.name,
    location: property.location,
    savedAt: property.savedAt,
    status: LOCAL_STATUS,
    value: hasPrice ? a.homeValue : null,
    sqft,
    valuePerSqft: hasPrice && sqft ? a.homeValue / sqft : null,
    bedrooms: null,
    bathrooms: null,
    monthlyRent: a.monthlyRent > 0 ? a.monthlyRent : null,
    grossYieldPercent: hasPrice && a.monthlyRent > 0 ? yields.grossYieldPercent : null,
    monthlyCashFlow: hasPrice ? scenario.monthlyCashFlow : null,
    equity: hasPrice ? a.homeValue - financing.loanAmount : null,
    loanBalance: financing.loanAmount,
    capRatePercent: hasPrice ? yields.capRatePercent : null,
    cashOnCashPercent: scenario.cashOnCashReturnPercent,
    capitalRequired: acquisition.totalCapitalRequired,
  };
}

export interface LocalPortfolioTotals {
  count: number;
  totalValue: number;
  totalLoans: number;
  totalEquity: number;
  monthlyRent: number;
  monthlyCashFlow: number;
  capitalRequired: number;
  /** Total yearly rent / total value. Null without any value. */
  grossYieldPercent: number | null;
  /** Total loans / total value. Null without any value. */
  loanToValuePercent: number | null;
  /** Properties whose year-one cash flow is negative. */
  negativeCashFlowCount: number;
}

export function localTotals(rows: readonly LocalPortfolioRow[]): LocalPortfolioTotals {
  const sum = (pick: (row: LocalPortfolioRow) => number | null) => rows.reduce((total, row) => total + (pick(row) ?? 0), 0);
  const totalValue = sum((row) => row.value);
  const totalLoans = rows.reduce((total, row) => total + (row.value !== null ? row.loanBalance : 0), 0);
  const monthlyRent = sum((row) => row.monthlyRent);
  return {
    count: rows.length,
    totalValue,
    totalLoans,
    totalEquity: sum((row) => row.equity),
    monthlyRent,
    monthlyCashFlow: sum((row) => row.monthlyCashFlow),
    capitalRequired: rows.reduce((total, row) => total + row.capitalRequired, 0),
    grossYieldPercent: totalValue > 0 ? ((monthlyRent * 12) / totalValue) * 100 : null,
    loanToValuePercent: totalValue > 0 ? (totalLoans / totalValue) * 100 : null,
    negativeCashFlowCount: rows.filter((row) => row.monthlyCashFlow !== null && row.monthlyCashFlow < 0).length,
  };
}

// ---------------------------------------------------------------------------
// Kept in this browser
// ---------------------------------------------------------------------------

export interface LocalStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function parseProperty(raw: unknown, options: AssumptionParseOptions): LocalProperty | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== "string" || !isLocalId(r.id) || typeof r.name !== "string") return null;
  const name = tidy(r.name, MAX_NAME_LENGTH);
  const assumptions = parseStoredAssumptions(JSON.stringify(r.assumptions ?? null), options);
  if (name === "" || assumptions === null) return null;
  const savedAt = typeof r.savedAt === "string" && !Number.isNaN(Date.parse(r.savedAt)) ? r.savedAt : new Date(0).toISOString();
  return { id: r.id.slice(0, 80), name, location: typeof r.location === "string" ? tidy(r.location, MAX_LOCATION_LENGTH) : "", assumptions, savedAt };
}

/** The saved properties. Damaged entries and duplicate ids are dropped; nothing is invented in their place. */
export function parseLocalProperties(text: string | null, options: AssumptionParseOptions = {}): LocalProperty[] {
  try {
    const parsed: unknown = JSON.parse(text ?? "null");
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    return parsed
      .map((raw) => parseProperty(raw, options))
      .filter((property): property is LocalProperty => {
        if (!property || seen.has(property.id)) return false;
        seen.add(property.id);
        return true;
      })
      .slice(0, MAX_KEPT);
  } catch {
    return [];
  }
}

export function readLocalProperties(store: Pick<LocalStore, "getItem">, accountId: string | null, options: AssumptionParseOptions = {}): LocalProperty[] {
  try {
    return parseLocalProperties(store.getItem(localPortfolioKey(accountId)), options);
  } catch {
    return [];
  }
}

export function writeLocalProperties(store: LocalStore, accountId: string | null, list: readonly LocalProperty[]): boolean {
  try {
    store.setItem(localPortfolioKey(accountId), JSON.stringify(list.slice(0, MAX_KEPT)));
    return true;
  } catch {
    return false;
  }
}
