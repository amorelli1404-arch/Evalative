"use client";

/**
 * components/dashboard/useSavedScenarios.ts
 *
 * The named scenarios saved in this browser for the open property. The list
 * rules (limit, names) and the storage format live in lib/scenarioCompare.ts.
 */

import { useCallback, useEffect, useState } from "react";
import type { PropertyAssumptions } from "../../lib/premiumTypes";
import { SCENARIO_ERROR_COPY, addScenario, readScenarios, removeScenario, scenarioAddError, writeScenarios, type NamedScenario } from "../../lib/scenarioCompare";
import { useConnectedProperty } from "./AssumptionsContext";

const NOT_REMEMBERED = "Kept for now, but this browser is blocking storage, so it will be gone after a reload.";

export interface SavedScenarios {
  scenarios: NamedScenario[];
  /** Saves a snapshot. Returns why it could not be saved, or null. */
  save: (name: string, assumptions: PropertyAssumptions) => string | null;
  remove: (id: string) => void;
  /** Set when the browser refused to remember the list. */
  storageWarning: string | null;
}

// Looked up per call: reading window.localStorage can itself throw when storage is blocked.
const browserStore = {
  getItem: (key: string) => window.localStorage.getItem(key),
  setItem: (key: string, value: string) => window.localStorage.setItem(key, value),
};

export function useSavedScenarios(): SavedScenarios {
  const { propertyId } = useConnectedProperty();
  const [scenarios, setScenarios] = useState<NamedScenario[]>([]);
  const [storageWarning, setStorageWarning] = useState<string | null>(null);

  useEffect(() => {
    const reload = () => setScenarios(readScenarios(browserStore, propertyId));
    reload();
    // Fires when another tab saves or removes one.
    window.addEventListener("storage", reload);
    return () => window.removeEventListener("storage", reload);
  }, [propertyId]);

  // Another tab may have changed the list since it was read; only a browser that cannot store relies on memory.
  const latest = useCallback(
    () => (storageWarning === null ? readScenarios(browserStore, propertyId) : scenarios),
    [storageWarning, propertyId, scenarios],
  );

  const replace = useCallback((next: NamedScenario[]) => {
    setScenarios(next);
    setStorageWarning(writeScenarios(browserStore, propertyId, next) ? null : NOT_REMEMBERED);
  }, [propertyId]);

  const save = useCallback((name: string, assumptions: PropertyAssumptions) => {
    const current = latest();
    const error = scenarioAddError(current, name);
    if (error !== null) return SCENARIO_ERROR_COPY[error];
    replace(addScenario(current, name, assumptions));
    return null;
  }, [latest, replace]);

  const remove = useCallback((id: string) => replace(removeScenario(latest(), id)), [latest, replace]);

  return { scenarios, save, remove, storageWarning };
}
