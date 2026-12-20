/**
 * lib/verdictCopy.ts
 *
 * The words shown for the investment verdict, in one place. The engine's
 * keys stay `buy` / `hold` / `avoid` (lib/workspaceAnalytics.ts); only what
 * the reader sees is Buy / Investigate / Pass.
 */

import type { AssessmentRating, InvestmentAssessment } from "./workspaceAnalytics";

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

/**
 * The clause used wherever a Buy is held back. It names no cause, so it is
 * true for both: low valuation reliability and sample data.
 */
export const VERDICT_CAP_NOTE = `a ${VERDICT_WORD.buy} is capped at ${VERDICT_WORD.hold}`;

/** What the two causes of a cap are, for a legend or a help line. */
export const VERDICT_CAP_CAUSES = `${VERDICT_CAP_NOTE.charAt(0).toUpperCase()}${VERDICT_CAP_NOTE.slice(1)} when the valuation evidence is thin, and whenever the figures are sample data.`;

/**
 * The sentence shown beside a capped verdict, with the reason the engine
 * gave: "Capped from Buy to Investigate. These figures are sample data, ...".
 * Null when the verdict was not capped, so nothing is shown.
 */
export function verdictCapSentence(assessment: Pick<InvestmentAssessment, "isCapped" | "capReason">): string | null {
  if (!assessment.isCapped || assessment.capReason === null) return null;
  return `Capped from ${VERDICT_WORD.buy} to ${VERDICT_WORD.hold}. ${assessment.capReason}`;
}
