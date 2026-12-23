"use client";

/**
 * components/dashboard/guide/useGuideSwitch.ts
 *
 * Starts the Quick guide. The shell holds this and nothing else of it, so the
 * frame and its navigation do not redraw as the guide moves on.
 */

import { useCallback, useRef, useState, type RefObject } from "react";
import { rememberInvite } from "../../../lib/firstVisit";
import { browserStore } from "../usePersistedAssumptions";

export interface GuideSwitch {
  /** Counts the starts: 0 until the first. */
  run: number;
  start: () => void;
  /** The button in the top bar, which gets the keyboard back at the end. */
  buttonRef: RefObject<HTMLButtonElement>;
}

export function useGuideSwitch(): GuideSwitch {
  const [run, setRun] = useState(0);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const start = useCallback(() => {
    // Whoever takes the guide need not be invited to it, here or on the website.
    rememberInvite(browserStore, "started");
    setRun((count) => count + 1);
  }, []);
  return { run, start, buttonRef };
}
