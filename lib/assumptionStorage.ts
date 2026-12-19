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
  /**
   * Lowest allowed value per field; a saved value below it is raised to it.
   * ASSUMPTION_FIELDS from AssumptionsContext can be passed as it is.
   */
  minimums?: Partial<Record<AssumptionKey, { min: number }>>;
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
  const minimums = options.minimums ?? {};
  const keys = Object.keys(defaults) as AssumptionKey[];
  return keys.reduce<PropertyAssumptions>((merged, key) => {
    const value = Object.prototype.hasOwnProperty.call(parsed, key) ? parsed[key] : undefined;
    if (typeof value !== "number" || !Number.isFinite(value)) return merged;
    const minimum = minimums[key]?.min;
    return { ...merged, [key]: typeof minimum === "number" ? Math.max(minimum, value) : value };
  }, { ...defaults });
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
