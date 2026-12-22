/**
 * components/dashboard/verdict/copy.ts
 *
 * The words and colors of the verdict: its three ratings, how far the
 * valuation behind it can be relied on, and the three inputs that can move it.
 */

import { ASSESSMENT_MAX_POINTS, type AssessmentRating, type AssessmentReliability } from "../../../lib/workspaceAnalytics";
import type { VerdictChange } from "../../../lib/verdictSensitivity";
import { VERDICT_CAP_NOTE, VERDICT_LINE, VERDICT_WORD } from "../../../lib/verdictCopy";
import { COLORS } from "../theme";
import { formatCurrency } from "../ui";

export const RATING_COPY: Record<AssessmentRating, { label: string; color: string; line: string }> = {
  buy: { label: VERDICT_WORD.buy, color: COLORS.moss, line: VERDICT_LINE.buy },
  hold: { label: VERDICT_WORD.hold, color: COLORS.ochre, line: VERDICT_LINE.hold },
  avoid: { label: VERDICT_WORD.avoid, color: COLORS.clay, line: VERDICT_LINE.avoid },
};

export const RELIABILITY_COPY: Record<AssessmentReliability, { label: string; detail: string; color: string }> = {
  high: { label: "High", detail: "Automated valuation confidence of 80% or more.", color: COLORS.moss },
  medium: { label: "Medium", detail: "Automated valuation confidence between 50% and 80%.", color: COLORS.ochre },
  low: { label: "Low", detail: `No automated valuation, or confidence below 50%: ${VERDICT_CAP_NOTE}.`, color: COLORS.clay },
  sample: { label: "Sample data", detail: "Figures use the demonstration property, not a real address.", color: COLORS.ochre },
};

/** For a home kept in this browser: its price is the reader's, the comparables around it are not real. */
export const OWN_RELIABILITY_DETAIL = "Your price is compared with sample comparables, not real homes nearby.";

export const TOTAL_POINTS = Object.values(ASSESSMENT_MAX_POINTS).reduce((sum, points) => sum + points, 0);

export const formatRate = (value: number) => `${value.toFixed(3).replace(/0$/, "")}%`;

export const LEVER_COPY: Record<VerdictChange["lever"], { label: string; format: (value: number) => string; bound: Record<VerdictChange["direction"], string> }> = {
  price: { label: "Purchase price", format: formatCurrency, bound: { improves: "or less", weakens: "or more" } },
  rent: { label: "Monthly rent", format: (v) => `${formatCurrency(v)}/mo`, bound: { improves: "or more", weakens: "or less" } },
  rate: { label: "Mortgage rate", format: formatRate, bound: { improves: "or lower", weakens: "or higher" } },
};
