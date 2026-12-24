import { SAMPLE_HOME, type MarketingSample } from "../../lib/marketingSamples";

/**
 * components/marketing/SampleEvaluations.tsx
 *
 * What the sample answer (decisions/) needs from an engine sample:
 *
 * - SAMPLE_PLACE: the sample-home label, built from the demo assumptions.
 * - toCardContent: the words and the number of one answer.
 *
 * No sample figure is typed here. Every number comes from
 * lib/marketingSamples.ts, which runs the demo engine.
 */

const usd = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;

/** "Sample home, $425,000, kept for 7 years", from the demo assumptions. */
export const SAMPLE_PLACE = `${SAMPLE_HOME.label}, ${usd(SAMPLE_HOME.value)}, kept for ${SAMPLE_HOME.years} years`;

/** One answer: what to do, the number behind it, why, and what to do next. */
export interface SampleCardContent {
  verdict: string;
  number: string;
  numberCaption: string;
  reason: string;
  next: string;
}

export function toCardContent(s: MarketingSample): SampleCardContent {
  return { verdict: s.verdict, number: s.number, numberCaption: s.numberCaption, reason: s.reason, next: s.next };
}
