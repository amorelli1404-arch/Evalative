"use client";

/**
 * components/dashboard/usePropertyFacts.ts
 *
 * The facts the user has recorded by hand for one connected property, read
 * from and written to this browser's storage (rules in lib/propertyFacts.ts).
 * Nothing here is sent to the backend or placed in the SWR cache.
 *
 * The header and the editor each call this hook; a save in one is announced
 * with a window event so the other re-reads, and the browser's own "storage"
 * event covers a save made in another tab. The sample property (no id) always
 * reads as empty and refuses to save.
 */

import { useEffect, useState } from "react";
import { clearPropertyFacts, readPropertyFacts, writePropertyFacts, type EnteredFacts, type FactStore } from "../../lib/propertyFacts";

export const FACTS_CHANGED_EVENT = "evalative:property-facts-changed";
const NO_FACTS: EnteredFacts = {};

// Looked up per call: reading window.localStorage can itself throw when storage is blocked.
export const factStore: FactStore = {
  getItem: (key) => window.localStorage.getItem(key),
  setItem: (key, value) => window.localStorage.setItem(key, value),
  removeItem: (key) => window.localStorage.removeItem(key),
};

export interface PropertyFactsState {
  facts: EnteredFacts;
  /** False until this browser's storage has been read for the property now open. */
  isLoaded: boolean;
  /** Saves the record. False when there is no connected property or storage refused. */
  save: (facts: EnteredFacts) => boolean;
  /** Removes the record. False when there is no connected property or storage refused. */
  clear: () => boolean;
}

export function usePropertyFacts(propertyId: string | null): PropertyFactsState {
  const [loaded, setLoaded] = useState<{ propertyId: string | null; facts: EnteredFacts } | null>(null);

  useEffect(() => {
    const load = () => setLoaded({ propertyId, facts: readPropertyFacts(factStore, propertyId, new Date().getFullYear()) });
    load();
    if (!propertyId) return undefined;
    window.addEventListener(FACTS_CHANGED_EVENT, load);
    window.addEventListener("storage", load);
    return () => {
      window.removeEventListener(FACTS_CHANGED_EVENT, load);
      window.removeEventListener("storage", load);
    };
  }, [propertyId]);

  const isLoaded = loaded !== null && loaded.propertyId === propertyId;
  const announce = (isDone: boolean) => {
    if (isDone) window.dispatchEvent(new Event(FACTS_CHANGED_EVENT));
    return isDone;
  };

  return {
    facts: isLoaded ? loaded.facts : NO_FACTS,
    isLoaded,
    save: (facts) => announce(writePropertyFacts(factStore, propertyId, facts, new Date().getFullYear())),
    clear: () => announce(clearPropertyFacts(factStore, propertyId)),
  };
}
