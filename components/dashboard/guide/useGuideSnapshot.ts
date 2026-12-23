"use client";

/**
 * components/dashboard/guide/useGuideSnapshot.ts
 *
 * The open home's figures as they were before the Quick guide, and the way
 * back to them. Kept in this tab's storage, so a page reloaded in the middle
 * of the guide still has them. The renovation and refinance figures are only
 * kept while the page is open, and so is what they were.
 */

import { useAuth } from "@clerk/nextjs";
import { useRef } from "react";
import { useAccountService } from "../../../lib/api/accountService";
import { changedFigures, guideSnapshotKey, hasSameMarks, parseGuideSnapshot, takeGuideSnapshot, type GuideSnapshot } from "../../../lib/quickGuide";
import { ASSUMPTION_FIELDS, useAssumptions, type AssumptionsModelValue } from "../AssumptionsContext";
import { useDecisionEdits, type DecisionEdits } from "../decisions/DecisionEditsProvider";

/** Stands in where the browser refuses storage: then only a reload loses the snapshot. */
const inMemory = new Map<string, string>();

function readKept(key: string): string | null {
  try {
    return window.sessionStorage.getItem(key) ?? inMemory.get(key) ?? null;
  } catch {
    return inMemory.get(key) ?? null;
  }
}

function keep(key: string, value: string): void {
  try {
    window.sessionStorage.setItem(key, value);
  } catch {
    inMemory.set(key, value);
  }
}

function forget(key: string): void {
  inMemory.delete(key);
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    // Nothing was kept there either.
  }
}

const isSameEdits = (a: DecisionEdits, b: DecisionEdits): boolean => JSON.stringify(a) === JSON.stringify(b);

type Store = Pick<AssumptionsModelValue, "setAssumption" | "applyAssumptions" | "resetAssumptions">;

/** The values, and which of them count as typed or as reset, since the marks beside the figures and the saved home follow those. */
function restoreFigures(start: GuideSnapshot, { setAssumption, applyAssumptions, resetAssumptions }: Store): void {
  if (start.isReset) resetAssumptions();
  else applyAssumptions(start.assumptions);
  start.typed.forEach((key) => setAssumption(key, start.assumptions[key]));
}

export interface GuideFigures {
  /** False until the open home's own figures can have been read. */
  isReady: boolean;
  /** Remembers the figures on screen, unless this home still has some from before. */
  take: () => void;
  /** Lets go of them if nothing was changed. False when the reader has to be asked. */
  settle: () => boolean;
  putBack: () => void;
  /** What is on screen stays. */
  keepChanges: () => void;
}

export function useGuideSnapshot(homeId: string | null): GuideFigures {
  const store = useAssumptions();
  const { edits, changeEdits } = useDecisionEdits();
  const { isOn } = useAccountService();
  const { isLoaded } = useAuth();
  const editsBefore = useRef<Readonly<Record<string, DecisionEdits>>>({});
  const { assumptions, wasTyped, wasReset } = store;
  const key = guideSnapshotKey(homeId);

  const read = () => parseGuideSnapshot(readKept(key), ASSUMPTION_FIELDS);
  const letGo = () => {
    forget(key);
    const { [key]: _done, ...others } = editsBefore.current;
    editsBefore.current = others;
  };
  const putBack = () => {
    const start = read();
    const before = editsBefore.current[key];
    if (start) restoreFigures(start, store);
    if (before) changeEdits(() => before);
    letGo();
  };

  return {
    isReady: !isOn || isLoaded,
    take: () => {
      if (read() !== null) return;
      keep(key, JSON.stringify(takeGuideSnapshot(assumptions, wasTyped, wasReset())));
      editsBefore.current = { ...editsBefore.current, [key]: edits };
    },
    settle: () => {
      const start = read();
      const before = editsBefore.current[key];
      const hasChanges = (start !== null && changedFigures(start.assumptions, assumptions).length > 0) || (before !== undefined && !isSameEdits(before, edits));
      if (hasChanges) return false;
      // A figure typed again at its old value is no change, but it would now count as the reader's own.
      if (start !== null && !hasSameMarks(start, wasTyped, wasReset())) putBack();
      else letGo();
      return true;
    },
    putBack,
    keepChanges: letGo,
  };
}
