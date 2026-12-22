"use client";

/**
 * components/dashboard/useCaseSpread.ts
 *
 * How far apart the conservative and optimistic cases are, remembered in
 * this browser for every home. The limits and the stored format live in
 * lib/caseSpread.ts.
 */

import { useCallback, useEffect, useState } from "react";
import { CASE_SPREAD_KEY, DEFAULT_CASE_SPREAD, readCaseSpread, writeCaseSpread, type CaseSpread } from "../../lib/caseSpread";
import { browserStore } from "./usePersistedAssumptions";

const NOT_REMEMBERED = "Used for now, but this browser is blocking storage, so it will be gone after a reload.";

export interface CaseSpreadControl {
  spread: CaseSpread;
  setSpread: (next: CaseSpread) => void;
  /** Set when the browser refused to remember the spread. */
  storageWarning: string | null;
}

export function useCaseSpread(): CaseSpreadControl {
  const [spread, setShown] = useState<CaseSpread>(DEFAULT_CASE_SPREAD);
  const [storageWarning, setStorageWarning] = useState<string | null>(null);

  useEffect(() => {
    const load = () => setShown(readCaseSpread(browserStore));
    // Fires when another tab changes it; a null key means storage was cleared.
    const onStorage = (event: StorageEvent) => {
      if (event.key === CASE_SPREAD_KEY || event.key === null) load();
    };
    load();
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const setSpread = useCallback((next: CaseSpread) => {
    setShown(next);
    setStorageWarning(writeCaseSpread(browserStore, next) ? null : NOT_REMEMBERED);
  }, []);

  return { spread, setSpread, storageWarning };
}
