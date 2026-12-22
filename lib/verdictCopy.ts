/**
 * lib/verdictCopy.ts
 *
 * The words shown for the investment verdict, in one place. The engine's
 * keys stay `buy` / `hold` / `avoid` (lib/workspaceAnalytics.ts); only what
 * the reader sees is Buy / Investigate / Pass.
 */

import { ASSESSMENT_CAP_REASON, type AssessmentRating, type InvestmentAssessment } from "./workspaceAnalytics";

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

type Cap = Pick<InvestmentAssessment, "isCapped" | "capReason">;

/** For a home the reader saved in the browser: its figures are theirs, and only what they are compared with is a sample. */
export const OWN_CAP_REASON = "This home is compared with sample listings, which cannot support a Buy.";

/** Why the verdict was capped, in words that are true of the home it is for. */
export function capReasonOf({ isCapped, capReason }: Cap, isOwnHome = false): string | null {
  if (!isCapped) return null;
  return isOwnHome && capReason === ASSESSMENT_CAP_REASON.sample ? OWN_CAP_REASON : capReason;
}

/**
 * The sentence shown beside a capped verdict, with the reason the engine
 * gave: "Capped from Buy to Investigate. These figures are sample data, ...".
 * Null when the verdict was not capped, so nothing is shown.
 */
export function verdictCapSentence(assessment: Cap, isOwnHome = false): string | null {
  const reason = capReasonOf(assessment, isOwnHome);
  return reason === null ? null : `Capped from ${VERDICT_WORD.buy} to ${VERDICT_WORD.hold}. ${reason}`;
}
