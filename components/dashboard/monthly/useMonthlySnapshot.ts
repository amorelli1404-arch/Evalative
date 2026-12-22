"use client";

/**
 * components/dashboard/monthly/useMonthlySnapshot.ts
 *
 * Keeps this month's report up to date while the workspace is open. Mounted
 * once in the shell; it renders nothing and holds no state. The builder is
 * only loaded once there is something to record, and only a change in the
 * content is written.
 */

import { useEffect, useRef } from "react";
import type { CaptureInput } from "../../../lib/monthlyReport";
import { announceMonthlyChange, monthlyStore } from "./monthlyStore";
import { useMonthlyInput } from "./useMonthlyInput";

/** Long enough for the parts of one page load to arrive together. */
const SETTLE_DELAY_MS = 1500;

async function capture(input: CaptureInput, isCurrent: () => boolean): Promise<void> {
  const { captureMonthlyReport } = await import("../../../lib/monthlyReport");
  // Newer data may have arrived while the builder was loading.
  if (isCurrent() && captureMonthlyReport(monthlyStore, input, new Date()) === "saved") announceMonthlyChange();
}

export function useMonthlySnapshot(): void {
  const input = useMonthlyInput();
  const latest = useRef(input);
  latest.current = input;

  useEffect(() => {
    if (input === null) return undefined;
    let isActive = true;
    const isCurrent = () => isActive && latest.current === input;
    // A builder that could not be loaded is tried again with the next change or visit.
    const run = () => void capture(input, isCurrent).catch(() => undefined);
    const timer = window.setTimeout(run, SETTLE_DELAY_MS);
    // Leaving catches scenarios and plans saved meanwhile; returning catches a new month.
    document.addEventListener("visibilitychange", run);
    return () => {
      isActive = false;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", run);
    };
  }, [input]);
}
