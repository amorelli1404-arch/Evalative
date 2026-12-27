/**
 * lib/decisionGuide.ts
 *
 * The four decisions under the names the public tour asks them by
 * (lib/quickTour.ts), and whether this browser has already been through the
 * dashboard's former opening question, so the tour is not offered twice
 * (lib/firstVisit.ts).
 */

import type { DecisionChoice } from "./viewUrl";

export interface GuideOption {
  choice: DecisionChoice;
  label: string;
}

export const GUIDE_OPTIONS: readonly GuideOption[] = [
  { choice: "rent_vs_buy", label: "Buy or keep renting" },
  { choice: "sell_vs_rent", label: "Sell or rent out" },
  { choice: "renovate_vs_sell", label: "Renovate or sell as-is" },
  { choice: "refinance", label: "Refinance or keep my current mortgage" },
];

/** Kept in this browser once the reader had answered, or chosen to look around first. */
export const GUIDE_SEEN_KEY = "evalative.dashboard.guidedStart.v1";

export function hasSeenGuide(store: Pick<Storage, "getItem">): boolean {
  try {
    return store.getItem(GUIDE_SEEN_KEY) !== null;
  } catch {
    // Storage is blocked. Asking again is better than never asking.
    return false;
  }
}
