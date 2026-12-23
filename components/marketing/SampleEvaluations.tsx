import { SAMPLE_HOME, type MarketingSample } from "../../lib/marketingSamples";

/**
 * components/marketing/SampleEvaluations.tsx
 *
 * What the verdict chapter, the demo and the sample report share:
 *
 * - SAMPLE_PLACE: the sample-home label, built from the demo assumptions.
 * - THIN_DATA_SAMPLE: how a refusal ("not enough data") looks.
 * - toCardContent: an engine sample in the shape that verdict/Parts.tsx typesets.
 *
 * No sample figure is typed here. Every number comes from
 * lib/marketingSamples.ts, which runs the demo engine.
 */

const usd = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;

/** "Sample home, $425,000, kept for 7 years", from the demo assumptions. */
export const SAMPLE_PLACE = `${SAMPLE_HOME.label}, ${usd(SAMPLE_HOME.value)}, kept for ${SAMPLE_HOME.years} years`;

/** Card content shape shared by the engine samples and the refusal example. */
export interface SampleCardContent {
  verdict: string;
  number: string;
  numberCaption: string;
  reason: string;
  next: string;
  /** 0-100, or null when the card refuses to give a verdict. */
  confidence: number | null;
  /** Shown instead of the score when confidence is null. */
  confidenceNote?: string;
}

export const THIN_DATA_SAMPLE: SampleCardContent = {
  verdict: "Not enough data",
  number: "\u2014",
  numberCaption: "No figure given",
  reason: "For example, when we can't find a figure we need, such as the home's value or the rent. We'd rather say so than guess.",
  next: "Add the missing figure yourself, or ask a local agent or appraiser.",
  confidence: null,
  confidenceNote: "No score, because a figure is missing",
};

export function toCardContent(s: MarketingSample): SampleCardContent {
  return { verdict: s.verdict, number: s.number, numberCaption: s.numberCaption, reason: s.reason, next: s.next, confidence: s.confidence };
}
