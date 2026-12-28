/**
 * lib/affordability.ts
 *
 * "Can I afford this home?" the way a lender frames it: the monthly housing
 * payment against income (front ratio), all debt payments against income
 * (back ratio), and the cash needed on day one against the cash available.
 * From those, the highest price each limit allows and which one binds.
 *
 * The ratios default to the widely used 28% / 36% guideline and are
 * adjustable: lenders and loan programs differ, and this is not a loan
 * approval. Mortgage insurance on a small down payment is not counted, and
 * is flagged whenever it would apply. Income, debts and cash are the user's
 * own figures; nothing is assumed for them.
 */

import { calculateMonthlyMortgagePayment } from "./premiumTypes";

export interface AffordabilityProfile {
  /** Before tax, per year. */
  annualIncome: number;
  /** Car loans, student loans, card minimums: every monthly debt payment except housing. */
  monthlyDebts: number;
  /** Cash available for the down payment and closing costs. */
  cashAvailable: number;
  /** Housing payment as a share of gross monthly income a lender accepts (%). */
  frontRatioPercent: number;
  /** Housing plus other debts as a share of gross monthly income (%). */
  backRatioPercent: number;
}

export interface AffordabilityLoan {
  price: number;
  downPaymentPercent: number;
  interestRatePercent: number;
  loanTermYears: number;
  annualPropertyTaxPercent: number;
  annualInsurance: number;
  annualHoa: number;
  closingCostPercent: number;
}

export const DEFAULT_FRONT_RATIO_PERCENT = 28;
export const DEFAULT_BACK_RATIO_PERCENT = 36;
/** Below this down payment a conventional loan normally carries mortgage insurance. */
export const MORTGAGE_INSURANCE_BELOW_PERCENT = 20;

export const EMPTY_PROFILE: AffordabilityProfile = {
  annualIncome: 0,
  monthlyDebts: 0,
  cashAvailable: 0,
  frontRatioPercent: DEFAULT_FRONT_RATIO_PERCENT,
  backRatioPercent: DEFAULT_BACK_RATIO_PERCENT,
};

export type AffordabilityLimit = "housing_ratio" | "total_debt_ratio" | "cash";

export interface AffordabilityReady {
  status: "ok";
  /** Principal, interest, property tax, insurance and HOA for this home, per month. */
  housingPayment: number;
  /** The most a lender would accept for housing at these ratios. */
  maxHousingPayment: number;
  frontRatioPercent: number;
  backRatioPercent: number;
  /** Down payment plus closing costs. */
  cashNeeded: number;
  /** Highest price the income and debts support. 0 when debts already use up the allowance. */
  maxPriceByIncome: number;
  /** Highest price the cash supports. Null when no cash is needed (0% down, no closing costs). */
  maxPriceByCash: number | null;
  maxPrice: number;
  /** What caps maxPrice. */
  bindingLimit: AffordabilityLimit;
  fits: boolean;
  /** One sentence per limit this home breaks. Empty when it fits. */
  shortfalls: string[];
  summary: string;
  notes: string[];
}

export interface AffordabilityUnavailable {
  status: "insufficient_data";
  missing: string[];
}

export type AffordabilityResult = AffordabilityReady | AffordabilityUnavailable;

const usd = (value: number): string => `$${Math.round(Math.abs(value)).toLocaleString("en-US")}`;
const round1 = (value: number): number => Math.round(value * 10) / 10;
const ok = (value: number): boolean => Number.isFinite(value) && value >= 0;

/** Principal, interest, tax, insurance and HOA per month at a given price. */
export function monthlyHousingPayment(loan: AffordabilityLoan, price: number = loan.price): number {
  const principal = price * (1 - loan.downPaymentPercent / 100);
  return (
    calculateMonthlyMortgagePayment(principal, loan.interestRatePercent, loan.loanTermYears) +
    (price * (loan.annualPropertyTaxPercent / 100)) / 12 +
    loan.annualInsurance / 12 +
    loan.annualHoa / 12
  );
}

/**
 * The price at which the housing payment equals `maxPayment`. The payment is
 * a straight line in the price (insurance and HOA are fixed, the rest scales),
 * so this is exact.
 */
export function priceForPayment(loan: AffordabilityLoan, maxPayment: number): number {
  const fixed = loan.annualInsurance / 12 + loan.annualHoa / 12;
  const perDollar = monthlyHousingPayment({ ...loan, annualInsurance: 0, annualHoa: 0 }, 1);
  if (perDollar <= 0) return 0;
  return Math.max(0, (maxPayment - fixed) / perDollar);
}

export function assessAffordability(profile: AffordabilityProfile, loan: AffordabilityLoan): AffordabilityResult {
  const missing: string[] = [];
  if (!(Number.isFinite(profile.annualIncome) && profile.annualIncome > 0)) missing.push("Your yearly income before tax");
  if (!ok(profile.monthlyDebts)) missing.push("Your monthly debt payments");
  if (!ok(profile.cashAvailable)) missing.push("The cash you have available");
  if (!(profile.frontRatioPercent > 0 && profile.frontRatioPercent <= 100) || !(profile.backRatioPercent > 0 && profile.backRatioPercent <= 100)) {
    missing.push("Lender ratios between 1% and 100%");
  }
  if (!(Number.isFinite(loan.price) && loan.price > 0)) missing.push("The home's price");
  if (!(loan.loanTermYears > 0) || !ok(loan.interestRatePercent) || !(loan.downPaymentPercent >= 0 && loan.downPaymentPercent <= 100)) {
    missing.push("A valid loan: rate, term and down payment");
  }
  if (missing.length > 0) return { status: "insufficient_data", missing };

  const monthlyIncome = profile.annualIncome / 12;
  const frontAllowance = monthlyIncome * (profile.frontRatioPercent / 100);
  const backAllowance = monthlyIncome * (profile.backRatioPercent / 100) - profile.monthlyDebts;
  const maxHousingPayment = Math.max(0, Math.min(frontAllowance, backAllowance));
  const incomeLimit: AffordabilityLimit = backAllowance < frontAllowance ? "total_debt_ratio" : "housing_ratio";

  const housingPayment = monthlyHousingPayment(loan);
  const cashShare = (loan.downPaymentPercent + loan.closingCostPercent) / 100;
  const cashNeeded = loan.price * cashShare;

  const maxPriceByIncome = Math.floor(priceForPayment(loan, maxHousingPayment));
  const maxPriceByCash = cashShare > 0 ? Math.floor(profile.cashAvailable / cashShare) : null;
  const cashBinds = maxPriceByCash !== null && maxPriceByCash < maxPriceByIncome;
  const maxPrice = cashBinds ? (maxPriceByCash as number) : maxPriceByIncome;
  const bindingLimit: AffordabilityLimit = cashBinds ? "cash" : incomeLimit;

  const frontRatio = (housingPayment / monthlyIncome) * 100;
  const backRatio = ((housingPayment + profile.monthlyDebts) / monthlyIncome) * 100;

  const shortfalls: string[] = [];
  if (frontRatio > profile.frontRatioPercent) {
    shortfalls.push(`The housing payment of ${usd(housingPayment)} a month is ${round1(frontRatio)}% of your income; the limit used is ${profile.frontRatioPercent}% (${usd(frontAllowance)}).`);
  }
  if (backRatio > profile.backRatioPercent) {
    shortfalls.push(`Housing plus your other debts come to ${round1(backRatio)}% of your income; the limit used is ${profile.backRatioPercent}%.`);
  }
  if (cashNeeded > profile.cashAvailable) {
    shortfalls.push(`You need ${usd(cashNeeded)} for the down payment and closing costs and have ${usd(profile.cashAvailable)}: ${usd(cashNeeded - profile.cashAvailable)} short.`);
  }
  const fits = shortfalls.length === 0;

  const limitWords: Record<AffordabilityLimit, string> = {
    housing_ratio: "the housing payment as a share of your income",
    total_debt_ratio: "your existing debts",
    cash: "the cash you have for the down payment and closing costs",
  };
  const summary = fits
    ? `This home fits: at these figures you could go up to about ${usd(maxPrice)}, limited by ${limitWords[bindingLimit]}.`
    : maxPrice > 0
      ? `This home is out of reach at these figures. The most they support is about ${usd(maxPrice)}, limited by ${limitWords[bindingLimit]}.`
      : `These figures do not support a purchase: ${limitWords[bindingLimit]} leave no room for a housing payment.`;

  const notes = [
    `Ratios used: ${profile.frontRatioPercent}% of gross income for housing, ${profile.backRatioPercent}% for all debts. A common guideline, not a loan approval; lenders and loan programs differ.`,
    "The housing payment counts principal, interest, property tax, insurance and HOA. Upkeep is not part of a lender's ratio.",
  ];
  if (loan.downPaymentPercent < MORTGAGE_INSURANCE_BELOW_PERCENT) {
    notes.push(`With less than ${MORTGAGE_INSURANCE_BELOW_PERCENT}% down, a conventional loan normally adds mortgage insurance. It is not counted here, so the real payment would be higher.`);
  }

  return {
    status: "ok",
    housingPayment,
    maxHousingPayment,
    frontRatioPercent: round1(frontRatio),
    backRatioPercent: round1(backRatio),
    cashNeeded,
    maxPriceByIncome,
    maxPriceByCash,
    maxPrice,
    bindingLimit,
    fits,
    shortfalls,
    summary,
    notes,
  };
}

// ---------------------------------------------------------------------------
// Kept in this browser
// ---------------------------------------------------------------------------

/** One record per client. Figures for no client in particular keep a slot of their own, which no client is ever shown. */
export const AFFORDABILITY_STORAGE_KEY = "evalative.affordability.profile.v1";
const affordabilityKey = (clientId: string | null): string => (clientId === null ? AFFORDABILITY_STORAGE_KEY : `${AFFORDABILITY_STORAGE_KEY}:${encodeURIComponent(clientId)}`);

export interface ProfileStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** Forgets one client's figures, for when the client is removed. */
export function removeProfile(store: { removeItem(key: string): void }, clientId: string): boolean {
  try {
    store.removeItem(affordabilityKey(clientId));
    return true;
  } catch {
    return false;
  }
}

/** The saved profile; any missing or invalid figure falls back to its empty default. */
export function readProfile(store: ProfileStore, clientId: string | null = null): AffordabilityProfile {
  try {
    const parsed: unknown = JSON.parse(store.getItem(affordabilityKey(clientId)) ?? "null");
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return { ...EMPTY_PROFILE };
    const profile = { ...EMPTY_PROFILE };
    for (const key of Object.keys(EMPTY_PROFILE) as (keyof AffordabilityProfile)[]) {
      const value = (parsed as Record<string, unknown>)[key];
      if (typeof value === "number" && ok(value)) profile[key] = value;
    }
    return profile;
  } catch {
    return { ...EMPTY_PROFILE };
  }
}

export function writeProfile(store: ProfileStore, profile: AffordabilityProfile, clientId: string | null = null): boolean {
  try {
    store.setItem(affordabilityKey(clientId), JSON.stringify(profile));
    return true;
  } catch {
    return false;
  }
}
