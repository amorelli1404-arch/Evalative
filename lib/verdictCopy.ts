/**
 * lib/verdictCopy.ts
 *
 * The words shown for the investment verdict, in one place. The engine's
 * keys stay `buy` / `hold` / `avoid` (lib/workspaceAnalytics.ts); only what
 * the reader sees is Buy / Investigate / Pass.
 */

import type { AssessmentRating } from "./workspaceAnalytics";

export const VERDICT_WORD: Record<AssessmentRating, string> = {
  buy: "Buy",
  hold: "Investigate",
  avoid: "Pass",
};

export const VERDICT_LINE: Record<AssessmentRating, string> = {
  buy: "The numbers support buying at this price.",
  hold: "Workable, but not compelling at this price. Check the open points, or negotiate.",
  avoid: "At this price the numbers don't support the purchase.",
};

/** The sentence used wherever low valuation reliability holds a Buy back. */
export const VERDICT_CAP_NOTE = `a ${VERDICT_WORD.buy} is capped at ${VERDICT_WORD.hold}`;
