"use client";

/**
 * components/dashboard/monthly/useMonthlyReports.ts
 *
 * The signed-in account's monthly reports for the client update. Opening the
 * view brings the current month up to date first, so work saved a moment ago
 * is in it.
 */

import { useEffect, useState } from "react";
import { captureMonthlyReport, readMonthlyReports, reportsOf, type MonthlyReport } from "../../../lib/monthlyReport";
import { MONTHLY_REPORTS_CHANGED_EVENT, isMonthlyKept, monthlyStore } from "./monthlyStore";
import { useMonthlyInput } from "./useMonthlyInput";

export interface MonthlyReportsState {
  /** Newest month first. */
  reports: MonthlyReport[];
  /** The browser accepted them; otherwise they last until the page closes. */
  isKept: boolean;
  /** Account properties could not be read, so they may be missing or out of date in this month's report. */
  isAccountIncomplete: boolean;
}

/** Null until the workspace's properties are loaded and the current month is prepared. */
export function useMonthlyReports(): MonthlyReportsState | null {
  const input = useMonthlyInput();
  const [state, setState] = useState<{ accountId: string | null; value: MonthlyReportsState } | null>(null);

  useEffect(() => {
    if (input === null) return undefined;
    const { accountId, isAccountComplete } = input;
    const load = () => setState({ accountId, value: { reports: reportsOf(readMonthlyReports(monthlyStore), accountId), isKept: isMonthlyKept(), isAccountIncomplete: !isAccountComplete } });
    const result = captureMonthlyReport(monthlyStore, input, new Date());
    // "waiting": the list of properties is about to change, which runs this again.
    if (result !== "waiting") load();
    window.addEventListener(MONTHLY_REPORTS_CHANGED_EVENT, load);
    window.addEventListener("storage", load);
    return () => {
      window.removeEventListener(MONTHLY_REPORTS_CHANGED_EVENT, load);
      window.removeEventListener("storage", load);
    };
  }, [input]);

  // Reports belong to the account they were read for, never to the one signed in since.
  return input !== null && state !== null && state.accountId === input.accountId ? state.value : null;
}
