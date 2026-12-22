/**
 * components/dashboard/monthly/monthlyStore.ts
 *
 * Where the monthly reports are kept: this browser, or this page's memory
 * when the browser refuses. Kept free of the report builder, because the
 * workspace shell loads this file.
 */

import { withMemoryFallback } from "../../../lib/ownDraft";
import { MONTHLY_REPORTS_KEY } from "../../../lib/personalSlots";
import { factStore } from "../usePropertyFacts";

export const MONTHLY_REPORTS_CHANGED_EVENT = "evalative:monthly-reports-changed";

export const monthlyStore = withMemoryFallback(factStore);

export function announceMonthlyChange(): void {
  window.dispatchEvent(new Event(MONTHLY_REPORTS_CHANGED_EVENT));
}

/** False when the browser refused, so what is shown lasts only until the page closes. */
export function isMonthlyKept(): boolean {
  try {
    return factStore.getItem(MONTHLY_REPORTS_KEY) === monthlyStore.getItem(MONTHLY_REPORTS_KEY);
  } catch {
    return false;
  }
}
