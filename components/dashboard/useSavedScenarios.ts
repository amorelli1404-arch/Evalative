"use client";

/**
 * components/dashboard/useSavedScenarios.ts
 *
 * The named scenarios saved in this browser for the open property, synced or
 * kept in this browser. The list rules (limit, names) and the storage format live in lib/scenarioCompare.ts.
 */

import { useCallback, useEffect, useState } from "react";
import type { PropertyAssumptions } from "../../lib/premiumTypes";
import { SCENARIO_ERROR_COPY, addScenario, readScenarios, removeScenario, scenarioAddError, writeScenarios, type NamedScenario } from "../../lib/scenarioCompare";
import { useOpenProperty } from "./workspace/useOpenProperty";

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

const NONE: NamedScenario[] = [];

export function useSavedScenarios(): SavedScenarios {
  const { id: propertyId } = useOpenProperty();
  // Held with the property they were read for, so another home's are never shown while this one's load.
  const [loaded, setLoaded] = useState<{ propertyId: string | null; scenarios: NamedScenario[] }>({ propertyId: null, scenarios: NONE });
  const scenarios = loaded.propertyId === propertyId ? loaded.scenarios : NONE;
  const [storageWarning, setStorageWarning] = useState<string | null>(null);

  useEffect(() => {
    const reload = () => setLoaded({ propertyId, scenarios: readScenarios(browserStore, propertyId) });
    reload();
    setStorageWarning(null);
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
    setLoaded({ propertyId, scenarios: next });
    setStorageWarning(writeScenarios(browserStore, propertyId, next) ? null : NOT_REMEMBERED);
  }, [propertyId]);

  const save = useCallback((name: string, assumptions: PropertyAssumptions) => {
    const current = latest();
    const error = scenarioAddError(current, name);
    if (error !== null) return SCENARIO_ERROR_COPY[error];
    replace(addScenario(current, name, assumptions, new Date().toISOString()));
    return null;
  }, [latest, replace]);

  const remove = useCallback((id: string) => replace(removeScenario(latest(), id)), [latest, replace]);

  return { scenarios, save, remove, storageWarning };
}
