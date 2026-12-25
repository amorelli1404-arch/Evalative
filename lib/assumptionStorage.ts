/**
 * lib/assumptionStorage.ts
 *
 * Where the dashboard's typed assumptions are remembered in this browser,
 * one saved set per property, so the rent or running costs typed for one
 * property never drive another's figures after a switch.
 *
 * The sample property keeps the original, un-suffixed key, so numbers a
 * user saved before per-property storage existed are still theirs. Each
 * connected property gets that key plus its id.
 *
 * Everything here is pure or takes the storage object as an argument; no
 * function touches `window`.
 */

import { DEFAULT_ASSUMPTIONS, type PropertyAssumptions } from "./premiumTypes";

export type AssumptionKey = keyof PropertyAssumptions;

/** The key AssumptionsContext has always used. It now holds the sample property's set. */
export const ASSUMPTIONS_STORAGE_KEY = "evalative.dashboard.assumptions.v1";

const PROPERTY_KEY_SEPARATOR = ":";

/** The storage key for a property's assumptions; null (or an empty id) is the sample property. */
export function assumptionStorageKey(propertyId: string | null | undefined): string {
  if (!propertyId) return ASSUMPTIONS_STORAGE_KEY;
  return `${ASSUMPTIONS_STORAGE_KEY}${PROPERTY_KEY_SEPARATOR}${encodeURIComponent(propertyId)}`;
}

export interface AssumptionParseOptions {
  /** Values for any field the saved set lacks or holds badly. Defaults to DEFAULT_ASSUMPTIONS. */
  defaults?: PropertyAssumptions;
  /** Allowed range per field; a saved value outside it is moved to the nearest end. ASSUMPTION_FIELDS can be passed as it is. */
  limits?: AssumptionLimits;
}

export type AssumptionLimits = Partial<Record<AssumptionKey, { min: number; max?: number }>>;

/** Every figure pulled inside its field's range, so no saved set can carry one the inputs would refuse. */
export function clampAssumptions(assumptions: PropertyAssumptions, limits: AssumptionLimits): PropertyAssumptions {
  const keys = Object.keys(assumptions) as AssumptionKey[];
  return keys.reduce<PropertyAssumptions>((clamped, key) => {
    const limit = limits[key];
    if (!limit) return clamped;
    return { ...clamped, [key]: Math.min(limit.max ?? Infinity, Math.max(limit.min, assumptions[key])) };
  }, assumptions);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    // Not JSON: someone else wrote this key, or the write was cut short. Treated as nothing saved.
    return undefined;
  }
}

/**
 * Reads a saved set back into a full PropertyAssumptions. Only known fields
 * holding finite numbers are taken; everything else falls back to the
 * defaults. Returns null when there is nothing usable (no value, not JSON,
 * not an object), so the caller can tell "nothing saved" from "saved".
 */
export function parseStoredAssumptions(raw: string | null | undefined, options: AssumptionParseOptions = {}): PropertyAssumptions | null {
  if (!raw) return null;
  const parsed = parseJson(raw);
  if (!isPlainObject(parsed)) return null;

  const defaults = options.defaults ?? DEFAULT_ASSUMPTIONS;
  const keys = Object.keys(defaults) as AssumptionKey[];
  const merged = keys.reduce<PropertyAssumptions>((picked, key) => {
    const value = Object.prototype.hasOwnProperty.call(parsed, key) ? parsed[key] : undefined;
    if (typeof value !== "number" || !Number.isFinite(value)) return picked;
    return { ...picked, [key]: value };
  }, { ...defaults });
  return clampAssumptions(merged, options.limits ?? {});
}

/** The JSON written to storage: the known assumption fields only, in a stable order. */
export function serialiseAssumptions(assumptions: PropertyAssumptions): string {
  const keys = Object.keys(DEFAULT_ASSUMPTIONS) as AssumptionKey[];
  const known = keys.reduce<Partial<PropertyAssumptions>>((picked, key) => ({ ...picked, [key]: assumptions[key] }), {});
  return JSON.stringify(known);
}

/** The part of the Web Storage API these helpers use; window.localStorage satisfies it. */
export interface AssumptionStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/**
 * The saved set for a property, or null when none is saved or storage cannot
 * be read (blocked in a private window, for instance). It reads only that
 * property's own key -- a property with nothing saved never inherits
 * another property's, or the sample's, numbers.
 */
export function readAssumptions(
  store: AssumptionStore,
  propertyId: string | null | undefined,
  options: AssumptionParseOptions = {},
): PropertyAssumptions | null {
  try {
    return parseStoredAssumptions(store.getItem(assumptionStorageKey(propertyId)), options);
  } catch {
    // Storage blocked: the dashboard still works, it just cannot remember.
    return null;
  }
}

/** What a property should start from after a switch: its saved set, or the defaults when it has none. */
export function assumptionsForProperty(
  store: AssumptionStore,
  propertyId: string | null | undefined,
  options: AssumptionParseOptions = {},
): PropertyAssumptions {
  return readAssumptions(store, propertyId, options) ?? { ...(options.defaults ?? DEFAULT_ASSUMPTIONS) };
}

/** Saves a property's set under its own key. Returns false when storage refused the write. */
export function writeAssumptions(store: AssumptionStore, propertyId: string | null | undefined, assumptions: PropertyAssumptions): boolean {
  try {
    store.setItem(assumptionStorageKey(propertyId), serialiseAssumptions(assumptions));
    return true;
  } catch {
    // Storage blocked or full: reported to the caller, which carries on without remembering.
    return false;
  }
}

// ---------------------------------------------------------------------------
// Live figures: what a synced property last put into its assumptions
// ---------------------------------------------------------------------------

/** The assumptions a synced property supplies. */
export const LIVE_FIGURE_KEYS = ["homeValue", "monthlyRent", "livingAreaSqft", "interestRatePercent"] as const;
export type LiveFigures = Partial<Pick<PropertyAssumptions, (typeof LIVE_FIGURE_KEYS)[number]>>;

const LIVE_FIGURES_STORAGE_KEY = "evalative.dashboard.liveFigures.v1";

function toLiveFigures(raw: unknown): LiveFigures | null {
  if (!isPlainObject(raw)) return null;
  return LIVE_FIGURE_KEYS.reduce<LiveFigures>((picked, key) => {
    const value = raw[key];
    return typeof value === "number" && Number.isFinite(value) ? { ...picked, [key]: value } : picked;
  }, {});
}

/** The live figures last applied to this property, or null when none have been. */
export function readLiveFigures(store: AssumptionStore, propertyId: string): LiveFigures | null {
  try {
    return toLiveFigures(parseJson(store.getItem(`${LIVE_FIGURES_STORAGE_KEY}${PROPERTY_KEY_SEPARATOR}${encodeURIComponent(propertyId)}`) ?? ""));
  } catch {
    return null;
  }
}

export function writeLiveFigures(store: AssumptionStore, propertyId: string, figures: LiveFigures): boolean {
  try {
    store.setItem(`${LIVE_FIGURES_STORAGE_KEY}${PROPERTY_KEY_SEPARATOR}${encodeURIComponent(propertyId)}`, JSON.stringify(figures));
    return true;
  } catch {
    return false;
  }
}

/**
 * The assumptions with fresh live figures put in. A figure the user has
 * changed since it was last applied is theirs and stays; one they left alone
 * follows the new data. With nothing applied before, a figure that is no longer
 * the starting default was typed while the property was syncing, so it stays too,
 * and so does one that was typed and happens to be the default (`typed`).
 */
export function applyLiveFigures(
  current: PropertyAssumptions,
  live: LiveFigures,
  lastApplied: LiveFigures | null,
  typed: ReadonlySet<keyof PropertyAssumptions> = new Set(),
): PropertyAssumptions {
  return LIVE_FIGURE_KEYS.reduce<PropertyAssumptions>((next, key) => {
    const value = live[key];
    const applied = lastApplied?.[key];
    const isUserEdit = current[key] !== (applied ?? DEFAULT_ASSUMPTIONS[key]) || (applied === undefined && typed.has(key));
    return value === undefined || isUserEdit ? next : { ...next, [key]: value };
  }, current);
}

/** How far the loan worked out from the share may be from the balance and still be that balance. */
const SAME_BALANCE = 0.001;

/**
 * The loan is kept as a share of the price. When a new estimate moves the
 * price, the share moves too, so what the reader owes stays the balance on
 * their account. A share they have set to something else is theirs and stays.
 */
export function keepOwed(before: PropertyAssumptions, after: PropertyAssumptions, owed: number | null | undefined): PropertyAssumptions {
  if (owed == null || after.homeValue === before.homeValue || after.homeValue <= 0) return after;
  const loan = before.homeValue * (1 - before.downPaymentPercent / 100);
  if (Math.abs(loan - owed) > before.homeValue * SAME_BALANCE) return after;
  return { ...after, downPaymentPercent: Math.max(0, (1 - owed / after.homeValue) * 100) };
}

/**
 * Splits the single shared set an earlier version kept into one for the
 * connected property and one for the sample. `sampleFigures` is what that
 * version remembered of the sample before live data overwrote it; without it
 * the sample goes back to the defaults. Null when there is nothing to split.
 */
export function splitSharedAssumptions(
  store: AssumptionStore,
  propertyId: string,
  sampleFiguresRaw: string | null,
  options: AssumptionParseOptions = {},
): { property: PropertyAssumptions; sample: PropertyAssumptions } | null {
  if (readAssumptions(store, propertyId, options) !== null) return null;
  const shared = readAssumptions(store, null, options);
  if (shared === null) return null;
  const { homeValue, livingAreaSqft, interestRatePercent } = DEFAULT_ASSUMPTIONS;
  const sampleFigures = toLiveFigures(parseJson(sampleFiguresRaw ?? "")) ?? { homeValue, livingAreaSqft, interestRatePercent };
  return { property: shared, sample: { ...shared, ...sampleFigures } };
}
