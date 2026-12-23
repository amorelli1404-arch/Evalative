"use client";

/**
 * components/dashboard/usePersistedAssumptions.ts
 *
 * The open property's numbers and which property that is, remembered in this
 * browser. Each property, the sample included, has its own set
 * (lib/assumptionStorage.ts), so switching never carries one property's rent
 * or price into another's figures. Used once, by AssumptionsProvider.
 */

import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { assumptionsForProperty, splitSharedAssumptions, writeAssumptions, type AssumptionParseOptions, type AssumptionStore } from "../../lib/assumptionStorage";
import { mayReopen } from "../../lib/accountTurn";
import { DEFAULT_ASSUMPTIONS, type PropertyAssumptions } from "../../lib/premiumTypes";

const PROPERTY_ID_STORAGE_KEY = "evalative.dashboard.propertyId.v1";
/** The account whose property is remembered above. */
const PROPERTY_OWNER_STORAGE_KEY = "evalative.dashboard.propertyOwner.v1";
/** Written by an earlier version that kept one shared set; read once to split it, then removed. */
const LEGACY_SAMPLE_FIGURES_KEY = "evalative.dashboard.sampleAssumptions.v1";
/** How long the numbers must rest before they are written to this browser. The screen never waits for this. */
const PERSIST_DELAY_MS = 300;

/** This browser's storage, looked up per call so that blocked storage throws inside the helpers' own handling. */
export const browserStore: AssumptionStore = {
  getItem: (key) => window.localStorage.getItem(key),
  setItem: (key, value) => window.localStorage.setItem(key, value),
};

function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    // Storage blocked (private window etc.) -- the dashboard still works, it just won't remember.
    return null;
  }
}

function writeStorage(key: string, value: string | null): void {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // Storage blocked -- the change still applies for this session.
  }
}

/** Held together so an edit can never be saved under another property. */
interface AssumptionSlot {
  /** Null is the sample property. */
  propertyId: string | null;
  assumptions: PropertyAssumptions;
}

/** The property this account had open. Another account's stays remembered for it, and closed to this one. */
function rememberedProperty(accountId: string | null): string | null {
  const propertyId = readStorage(PROPERTY_ID_STORAGE_KEY);
  if (propertyId === null || !mayReopen(readStorage(PROPERTY_OWNER_STORAGE_KEY), accountId)) return null;
  if (accountId !== null) writeStorage(PROPERTY_OWNER_STORAGE_KEY, accountId);
  return propertyId;
}

/** What was open when this account was last here, splitting the old shared set the first time. */
function loadSlot(options: AssumptionParseOptions, accountId: string | null, canReopen: boolean): AssumptionSlot {
  // Where it cannot be loaded, it stays remembered for the page that can.
  const propertyId = canReopen ? rememberedProperty(accountId) : null;
  const sharedWith = canReopen ? propertyId : readStorage(PROPERTY_ID_STORAGE_KEY);
  if (sharedWith) {
    const split = splitSharedAssumptions(browserStore, sharedWith, readStorage(LEGACY_SAMPLE_FIGURES_KEY), options);
    if (split && writeAssumptions(browserStore, sharedWith, split.property)) writeAssumptions(browserStore, null, split.sample);
  }
  writeStorage(LEGACY_SAMPLE_FIGURES_KEY, null);
  return { propertyId, assumptions: assumptionsForProperty(browserStore, propertyId, options) };
}

export interface PersistedAssumptions {
  propertyId: string | null;
  assumptions: PropertyAssumptions;
  setAssumptions: Dispatch<SetStateAction<PropertyAssumptions>>;
  /** Saves the open property's numbers and brings up another's; null is the sample. */
  switchTo: (propertyId: string | null) => void;
}

/**
 * `options` must keep its identity between renders. `accountId` is undefined until it is known; nothing is read or
 * kept before that. Without `canReopen` the page starts on the sample property, whatever an account had open.
 */
export function usePersistedAssumptions(options: AssumptionParseOptions, accountId: string | null | undefined, canReopen: boolean): PersistedAssumptions {
  const [slot, setSlot] = useState<AssumptionSlot>({ propertyId: null, assumptions: DEFAULT_ASSUMPTIONS });
  const [loaded, setLoaded] = useState(false);
  const unsavedRef = useRef<AssumptionSlot | null>(null);

  const flush = useCallback(() => {
    const unsaved = unsavedRef.current;
    if (unsaved === null) return;
    writeAssumptions(browserStore, unsaved.propertyId, unsaved.assumptions);
    unsavedRef.current = null;
  }, []);

  // Read saved numbers after mount so server and client render the same
  // defaults first (no hydration mismatch).
  useEffect(() => {
    if (accountId === undefined) return;
    flush();
    setSlot(loadSlot(options, accountId, canReopen));
    setLoaded(true);
  }, [options, accountId, canReopen, flush]);

  useEffect(() => {
    // Closing or leaving the page must not lose the last edits.
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [flush]);

  useEffect(() => {
    if (!loaded) return;
    unsavedRef.current = slot;
    const timer = window.setTimeout(flush, PERSIST_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [slot, loaded, flush]);

  const setAssumptions = useCallback((update: SetStateAction<PropertyAssumptions>) => {
    setSlot((prev) => ({ ...prev, assumptions: typeof update === "function" ? update(prev.assumptions) : update }));
  }, []);

  const switchTo = useCallback((propertyId: string | null) => {
    flush();
    writeStorage(PROPERTY_ID_STORAGE_KEY, propertyId);
    writeStorage(PROPERTY_OWNER_STORAGE_KEY, propertyId === null ? null : accountId ?? null);
    setSlot({ propertyId, assumptions: assumptionsForProperty(browserStore, propertyId, options) });
  }, [flush, options, accountId]);

  return { propertyId: slot.propertyId, assumptions: slot.assumptions, setAssumptions, switchTo };
}
