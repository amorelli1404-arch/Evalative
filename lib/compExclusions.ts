/**
 * lib/compExclusions.ts
 *
 * Which comparables the user has left out of the estimate, remembered per
 * property. Kept by address, because a comparable's id is only its position
 * in the latest list and can belong to a different home after a sync.
 */

import type { AssumptionStore } from "./assumptionStorage";
import type { CompProperty } from "./premiumTypes";

const STORAGE_KEY = "evalative.dashboard.excludedComps.v1";

function storageKey(propertyId: string | null): string {
  return propertyId ? `${STORAGE_KEY}:${encodeURIComponent(propertyId)}` : STORAGE_KEY;
}

/** The addresses left out; empty when none are, or when storage is blocked or holds something else. */
export function readExcludedComps(store: AssumptionStore, propertyId: string | null): string[] {
  try {
    const parsed: unknown = JSON.parse(store.getItem(storageKey(propertyId)) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((entry): entry is string => typeof entry === "string") : [];
  } catch {
    return [];
  }
}

/** Returns false when storage refused the write; the choice still holds for this visit. */
export function writeExcludedComps(store: AssumptionStore, propertyId: string | null, comps: CompProperty[]): boolean {
  try {
    store.setItem(storageKey(propertyId), JSON.stringify(comps.filter((comp) => !comp.included).map((comp) => comp.addressLabel)));
    return true;
  } catch {
    return false;
  }
}

export function excludeComps(comps: CompProperty[], excluded: string[]): CompProperty[] {
  return comps.map((comp) => (excluded.includes(comp.addressLabel) ? { ...comp, included: false } : comp));
}
