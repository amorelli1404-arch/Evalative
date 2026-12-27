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

/** After the word, wherever the verdict stands on its own: it judges the home as a rental, not as a place to live. */
export const VERDICT_SCOPE = "as a rental investment";

/** Beside the verdict, because the rent-or-buy answer for the same home can be the opposite. */
export const VERDICT_SCOPE_NOTE = "Buying it to live in is a different question, with its own answer.";

export const VERDICT_LINE: Record<AssessmentRating, string> = {
  buy: "The numbers support buying at this price.",
  hold: "It could work, but the price is not a clear bargain. Check the open points, or ask for a lower price.",
  avoid: "As a rental, the price and first-year rent don't support buying. Future price growth is not counted.",
};

/**
 * The clause used wherever a Buy is held back. It names no cause, so it is
 * true for both: low valuation reliability and sample data.
 */
export const VERDICT_CAP_NOTE = `a ${VERDICT_WORD.buy} is shown as ${VERDICT_WORD.hold}`;

/** What the two causes of a cap are, for a legend or a help line. */
export const VERDICT_CAP_CAUSES = `${VERDICT_CAP_NOTE.charAt(0).toUpperCase()}${VERDICT_CAP_NOTE.slice(1)} when there is too little evidence for the property's value, and whenever the figures are examples.`;

type Cap = Pick<InvestmentAssessment, "isCapped" | "capReason">;

/** For a home the reader saved in the browser: its figures are theirs, and only what they are compared with is a sample. */
export const OWN_CAP_REASON = "This property is compared with sample listings, not real ones, so we can't say Buy.";

/** Shown beside the verdict on a real home for which no rent was found or typed. */
export function startingRentSentence(monthlyRent: number): string {
  return `This uses a starting rent of $${monthlyRent.toLocaleString("en-US")} a month, not this property's own. Enter the real rent before relying on it.`;
}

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
  return reason === null ? null : `Shown as ${VERDICT_WORD.hold}, not ${VERDICT_WORD.buy}. ${reason}`;
}
