/**
 * lib/ownDraft.ts
 *
 * Changes to a property kept in this browser that the user has not saved.
 * All such properties share one working slot, so the changes are set aside
 * here when another property is opened and put back when the user returns.
 *
 * A draft belongs to one saved version. Once the property has been saved
 * again the draft is out of date and is ignored.
 */

import { parseStoredAssumptions, serialiseAssumptions, type AssumptionParseOptions } from "./assumptionStorage";
import { matchesSaved, type LocalProperty } from "./localPortfolio";
import type { PropertyAssumptions } from "./premiumTypes";

export interface DraftStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const ownDraftKey = (id: string): string => `evalative.workspace.ownDraft.v1:${encodeURIComponent(id)}`;

/** The unsaved changes, or null when there are none for the version now saved. */
export function readOwnDraft(store: DraftStore, property: LocalProperty, options: AssumptionParseOptions = {}): PropertyAssumptions | null {
  try {
    const parsed: unknown = JSON.parse(store.getItem(ownDraftKey(property.id)) ?? "null");
    if (typeof parsed !== "object" || parsed === null) return null;
    const { basedOnSavedAt, assumptions } = parsed as { basedOnSavedAt?: unknown; assumptions?: unknown };
    if (basedOnSavedAt !== property.savedAt) return null;
    return parseStoredAssumptions(JSON.stringify(assumptions ?? null), options);
  } catch {
    return null;
  }
}

/** Sets the figures aside; figures equal to the saved ones leave no draft. False when the browser refused. */
export function writeOwnDraft(store: DraftStore, property: LocalProperty, assumptions: PropertyAssumptions): boolean {
  if (matchesSaved(property, assumptions)) return clearOwnDraft(store, property.id);
  try {
    store.setItem(ownDraftKey(property.id), JSON.stringify({ basedOnSavedAt: property.savedAt, assumptions: JSON.parse(serialiseAssumptions(assumptions)) }));
    return true;
  } catch {
    return false;
  }
}

export function clearOwnDraft(store: DraftStore, id: string): boolean {
  try {
    store.removeItem(ownDraftKey(id));
    return true;
  } catch {
    return false;
  }
}

/** The same store, holding what the browser refuses to keep until the page closes. */
export function withMemoryFallback(store: DraftStore): DraftStore {
  const held = new Map<string, string>();
  return {
    getItem: (key) => held.get(key) ?? store.getItem(key),
    setItem: (key, value) => {
      try {
        store.setItem(key, value);
        held.delete(key);
      } catch {
        held.set(key, value);
      }
    },
    removeItem: (key) => {
      held.delete(key);
      store.removeItem(key);
    },
  };
}
