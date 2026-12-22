/**
 * lib/caseSpread.ts
 *
 * How far apart the conservative and optimistic cases are, as chosen by the
 * user and remembered in this browser. One choice for every home. The type
 * and the arithmetic live in premiumTypes.ts, beside the cases themselves.
 */

import { STANDARD_CASE_SPREAD, type CaseSpread, type ScenarioCase } from "./premiumTypes";

export type { CaseSpread } from "./premiumTypes";

/** The name each case is shown under. */
export const CASE_LABEL: Record<ScenarioCase, string> = {
  pessimistic: "Conservative",
  base: "Expected",
  optimistic: "Optimistic",
};

export const CASE_SPREAD_KEY = "evalative.dashboard.caseSpread.v1";

export const DEFAULT_CASE_SPREAD: CaseSpread = STANDARD_CASE_SPREAD;

type SpreadField = keyof CaseSpread;

export const CASE_SPREAD_LIMITS: Record<SpreadField, { min: number; max: number }> = {
  appreciationPoints: { min: 0, max: 10 },
  rentPercent: { min: 0, max: 50 },
  costPercent: { min: 0, max: 100 },
};

const FIELDS: readonly SpreadField[] = ["appreciationPoints", "rentPercent", "costPercent"];

export interface CaseSpreadStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function parseObject(raw: string | null): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(raw ?? "null");
    return typeof parsed === "object" && parsed !== null ? (parsed as Record<string, unknown>) : {};
  } catch {
    // Not JSON: the write was cut short or something else used the key. Treated as nothing saved.
    return {};
  }
}

/** A saved spread. Any field that is missing, not a number or out of range takes its standard value. */
export function parseCaseSpread(raw: string | null): CaseSpread {
  const saved = parseObject(raw);
  return FIELDS.reduce<CaseSpread>((spread, field) => {
    const value = saved[field];
    const { min, max } = CASE_SPREAD_LIMITS[field];
    const isUsable = typeof value === "number" && value >= min && value <= max;
    return isUsable ? { ...spread, [field]: value } : spread;
  }, { ...DEFAULT_CASE_SPREAD });
}

export function isStandardSpread(spread: CaseSpread): boolean {
  return FIELDS.every((field) => spread[field] === DEFAULT_CASE_SPREAD[field]);
}

/** The saved spread, or the standard one when storage is blocked. */
export function readCaseSpread(store: CaseSpreadStore): CaseSpread {
  try {
    return parseCaseSpread(store.getItem(CASE_SPREAD_KEY));
  } catch {
    return { ...DEFAULT_CASE_SPREAD };
  }
}

/** False when the browser refused to keep it. */
export function writeCaseSpread(store: CaseSpreadStore, spread: CaseSpread): boolean {
  try {
    store.setItem(CASE_SPREAD_KEY, JSON.stringify(spread));
    return true;
  } catch {
    return false;
  }
}
