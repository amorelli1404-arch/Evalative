/**
 * components/marketing/roadmapData.ts
 *
 * The footer's facts and the year of the copyright. Nothing here promises
 * what is still to come.
 */

import { PLAN_CUSTOM_LINE, PLAN_LINE, PLAN_NAME } from "../../lib/plan";

/**
 * Year shown in the footer copyright. A constant, not new Date(): the
 * footer renders inside client trees that are prerendered at build time,
 * so a computed year would mismatch on hydration after New Year. Update it
 * together with UPDATED.
 */
export const COPYRIGHT_YEAR = 2026;
const UPDATED = "Dec 2026";

/** The footer's facts, in reading order. */
export const SITE_FACTS: { k: string; v: string }[] = [
  { k: "Where", v: "United States" },
  { k: "For", v: "Real estate agencies" },
  { k: PLAN_NAME, v: `${PLAN_LINE}. ${PLAN_CUSTOM_LINE}` }, // third: footer.css gives it the width of two
  { k: "Sample dashboard", v: "Open to everyone, no account needed" },
  { k: "Updated", v: UPDATED },
];
