"use client";

/**
 * components/dashboard/usePersistedAssumptions.ts
 *
 * The open property's numbers and which property that is, remembered in this
 * browser. Each property, the sample included, has its own set
 * (lib/assumptionStorage.ts), so switching never carries one property's rent
 * or price into another's figures. Used once, by AssumptionsProvider.
 *
 * In an agency these belong to everybody, so a set is saved only once the
 * person changed something in it. Figures that came in by themselves are
 * shown, held here, and saved together with that first change: saved alone
 * they would stand in the way of what a colleague really entered.
 */

import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { assumptionsForProperty, assumptionStorageKey, readLiveFigures, splitSharedAssumptions, writeAssumptions, writeLiveFigures, type AssumptionParseOptions, type AssumptionStore, type LiveFigures } from "../../lib/assumptionStorage";
import { mayReopen } from "../../lib/accountTurn";
import { onStoredChange, sharedRecords, workspaceStorage } from "../../lib/agency/workspaceStorage";
import { DEFAULT_ASSUMPTIONS, type PropertyAssumptions } from "../../lib/premiumTypes";

const PROPERTY_ID_STORAGE_KEY = "evalative.dashboard.propertyId.v1";
/** The account whose property is remembered above. */
const PROPERTY_OWNER_STORAGE_KEY = "evalative.dashboard.propertyOwner.v1";
/** Written by an earlier version that kept one shared set; read once to split it, then removed. */
const LEGACY_SAMPLE_FIGURES_KEY = "evalative.dashboard.sampleAssumptions.v1";
/** How long the numbers must rest before they are written to this browser. The screen never waits for this. */
const PERSIST_DELAY_MS = 300;

/** This browser's storage, or the agency's records. Looked up per call, so that blocked storage throws inside the helpers' own handling. */
export const browserStore: AssumptionStore = workspaceStorage;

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
  /** The person changed something in it since it was opened. */
  isEdited: boolean;
}

/** The figures that came in by themselves for an agency's property and are not saved yet. */
let heldLive: { propertyId: string; figures: LiveFigures } | null = null;

export function readLastLiveFigures(propertyId: string): LiveFigures | null {
  return sharedRecords() !== null && heldLive?.propertyId === propertyId ? heldLive.figures : readLiveFigures(browserStore, propertyId);
}

export function keepLiveFigures(propertyId: string, figures: LiveFigures): void {
  if (sharedRecords() === null) writeLiveFigures(browserStore, propertyId, figures);
  else heldLive = { propertyId, figures };
}

/** Whether a set may be saved as it stands. */
const mayStore = (slot: AssumptionSlot): boolean => slot.isEdited || slot.propertyId === null || sharedRecords() === null;

/** What a colleague saved, with the figures changed here since `base` was read put back on top. */
function withOwnChanges(saved: PropertyAssumptions, base: PropertyAssumptions, mine: PropertyAssumptions): PropertyAssumptions {
  const changed = (Object.keys(mine) as (keyof PropertyAssumptions)[]).filter((key) => mine[key] !== base[key]);
  return { ...saved, ...Object.fromEntries(changed.map((key) => [key, mine[key]])) };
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
  // The old shared set was this browser's, so it says nothing about an agency's property.
  if (sharedWith && sharedRecords() === null) {
    const split = splitSharedAssumptions(browserStore, sharedWith, readStorage(LEGACY_SAMPLE_FIGURES_KEY), options);
    if (split && writeAssumptions(browserStore, sharedWith, split.property)) writeAssumptions(browserStore, null, split.sample);
  }
  if (sharedRecords() === null) writeStorage(LEGACY_SAMPLE_FIGURES_KEY, null);
  heldLive = null;
  return { propertyId, assumptions: assumptionsForProperty(browserStore, propertyId, options), isEdited: false };
}

export interface PersistedAssumptions {
  propertyId: string | null;
  assumptions: PropertyAssumptions;
  /** A change the person made. */
  setAssumptions: Dispatch<SetStateAction<PropertyAssumptions>>;
  /** Figures that came in by themselves. */
  takeIn: (update: (prev: PropertyAssumptions) => PropertyAssumptions) => void;
  /** Saves the open property's numbers and brings up another's; null is the sample. */
  switchTo: (propertyId: string | null) => void;
}

/**
 * `options` must keep its identity between renders. `accountId` is undefined until it is known; nothing is read or
 * kept before that. Without `canReopen` the page starts on the sample property, whatever an account had open.
 */
export function usePersistedAssumptions(options: AssumptionParseOptions, accountId: string | null | undefined, canReopen: boolean): PersistedAssumptions {
  const [slot, setSlot] = useState<AssumptionSlot>({ propertyId: null, assumptions: DEFAULT_ASSUMPTIONS, isEdited: false });
  const [loaded, setLoaded] = useState(false);
  const unsavedRef = useRef<AssumptionSlot | null>(null);
  /** The numbers as they were last read or saved. */
  const storedRef = useRef<PropertyAssumptions>(DEFAULT_ASSUMPTIONS);

  const flush = useCallback(() => {
    const unsaved = unsavedRef.current;
    if (unsaved === null) return;
    writeAssumptions(browserStore, unsaved.propertyId, unsaved.assumptions);
    if (sharedRecords() !== null && heldLive !== null && heldLive.propertyId === unsaved.propertyId) writeLiveFigures(browserStore, heldLive.propertyId, heldLive.figures);
    storedRef.current = unsaved.assumptions;
    unsavedRef.current = null;
  }, []);

  // Read saved numbers after mount so server and client render the same
  // defaults first (no hydration mismatch).
  useEffect(() => {
    if (accountId === undefined) return;
    flush();
    const slotNow = loadSlot(options, accountId, canReopen);
    storedRef.current = slotNow.assumptions;
    setSlot(slotNow);
    setLoaded(true);
  }, [options, accountId, canReopen, flush]);

  useEffect(() => {
    // Closing or leaving the page must not lose the last edits.
    window.addEventListener("beforeunload", flush);
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("beforeunload", flush);
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [flush]);

  useEffect(() => {
    if (!loaded || !mayStore(slot)) return;
    unsavedRef.current = slot;
    const timer = window.setTimeout(flush, PERSIST_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [slot, loaded, flush]);

  // A colleague, or another tab, changed this property's figures.
  const { propertyId: openId } = slot;
  useEffect(() => {
    if (!loaded || openId === null) return undefined;
    const key = assumptionStorageKey(openId);
    return onStoredChange((changed) => changed === key, () => {
      const saved = assumptionsForProperty(browserStore, openId, options);
      const base = storedRef.current;
      storedRef.current = saved;
      // Theirs were saved with the figures that had come in by then.
      heldLive = null;
      setSlot((prev) => (prev.propertyId === openId ? { ...prev, assumptions: mayStore(prev) ? withOwnChanges(saved, base, prev.assumptions) : saved } : prev));
    });
  }, [loaded, openId, options]);

  const setAssumptions = useCallback((update: SetStateAction<PropertyAssumptions>) => {
    setSlot((prev) => ({ ...prev, isEdited: true, assumptions: typeof update === "function" ? update(prev.assumptions) : update }));
  }, []);
  const takeIn = useCallback((update: (prev: PropertyAssumptions) => PropertyAssumptions) => {
    setSlot((prev) => ({ ...prev, assumptions: update(prev.assumptions) }));
  }, []);

  const switchTo = useCallback((propertyId: string | null) => {
    flush();
    writeStorage(PROPERTY_ID_STORAGE_KEY, propertyId);
    writeStorage(PROPERTY_OWNER_STORAGE_KEY, propertyId === null ? null : accountId ?? null);
    const assumptions = assumptionsForProperty(browserStore, propertyId, options);
    storedRef.current = assumptions;
    heldLive = null;
    setSlot({ propertyId, assumptions, isEdited: false });
  }, [flush, options, accountId]);

  return { propertyId: slot.propertyId, assumptions: slot.assumptions, setAssumptions, takeIn, switchTo };
}
