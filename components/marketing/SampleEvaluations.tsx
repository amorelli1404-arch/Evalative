import type { CSSProperties } from "react";
import type { MarketingSample, SampleDecision } from "../../lib/marketingSamples";
import { SAMPLE_HOME } from "../../lib/marketingSamples";
import { MARKETING_FONT as F } from "./tokens";
import { PHOTOS } from "./chapters/photos";
import Dial from "./cards/Dial";
import Seal from "./cards/Seal";
import DrumNumber from "./numbers/DrumNumber";
import "./cards/cards.css";

/**
 * components/marketing/SampleEvaluations.tsx
 *
 * This used to be a separate "Example verdicts" band. It is now merged into
 * the verdict chapter (InstantSampleReportPreview.tsx), so this module only
 * holds the content that chapter, the demo and the sample report dialog
 * share:
 *
 * - SAMPLE_PHOTOS: one representative photo per decision tab.
 * - THIN_DATA_SAMPLE: how a refusal ("not enough data") looks.
 * - SAMPLE_PLACE: the sample-home label, built from the demo assumptions.
 * - SampleCardParts: the four labelled parts plus confidence.
 *
 * No sample figure is typed here. Every number comes from
 * lib/marketingSamples.ts, which runs the demo engine.
 */

export interface SamplePhoto {
  src: string;
  width: number;
  height: number;
  /** CSS object-position from 1024px up / below 1024px (photos.ts focal points). */
  fpDesktop: string;
  fpMobile: string;
  alt: string;
}

// Self-hosted chapter photos (build-spec §5.1 review fix R7), so each
// decision keeps one photo across the page: the same kitchen, farmhouse and
// dining room as the "Choose your decision" chapter. Credits (Unsplash
// License): Jonathan Ikemura (kitchen), Clay Banks (farmhouse), Roberto
// Nickson (dining room); see public/hero/CREDITS.md. They are representative only:
// the sample home is not a real address.
const photo = (key: "kitchen" | "farmhouse" | "living", alt: string): SamplePhoto => {
  const p = PHOTOS[key];
  return { src: p.src, width: p.width, height: p.height, fpDesktop: p.fpDesktop, fpMobile: p.fpMobile, alt };
};

export const SAMPLE_PHOTOS: Record<SampleDecision, SamplePhoto> = {
  renovation_evaluation: photo("kitchen", "Representative photo of a kitchen in the evening, three lamps lit over a long stone island. It is not the sample home."),
  sell_vs_rent: photo("farmhouse", "Representative photo of a white clapboard house at dusk with its porch lit and a red front door. It is not the sample home."),
  rent_vs_buy: photo("living", "Representative photo of a dining room at sunset with a wide window on the ocean. It is not the sample home."),
};

/** Style props for a next/image showing a SamplePhoto with its focal points (object-cover). */
export function samplePhotoImageProps(p: SamplePhoto): { className: string; style: CSSProperties } {
  return {
    className: "object-cover [object-position:var(--fp-m)] lg:[object-position:var(--fp-d)]",
    style: { "--fp-d": p.fpDesktop, "--fp-m": p.fpMobile } as CSSProperties,
  };
}

const usd = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;

/** "Sample home, $425,000, 7-year horizon", from the demo assumptions. */
export const SAMPLE_PLACE = `${SAMPLE_HOME.label}, ${usd(SAMPLE_HOME.value)}, ${SAMPLE_HOME.years}-year horizon`;

/** Card content shape shared by the engine samples and the refusal example. */
export interface SampleCardContent {
  verdict: string;
  number: string;
  numberCaption: string;
  reason: string;
  next: string;
  /** 0-100, or null when the card refuses to give a verdict. */
  confidence: number | null;
  /** Shown instead of a bar when confidence is null. */
  confidenceNote?: string;
}

export const THIN_DATA_SAMPLE: SampleCardContent = {
  verdict: "Not enough data",
  number: "\u2014",
  numberCaption: "No figure given",
  reason: "Illustration: when there are too few recent local sales to support a number, the card will say so instead of guessing.",
  next: "Ask a local agent or appraiser for an in-person opinion.",
  confidence: null,
  confidenceNote: "Below the minimum: no verdict",
};

export function toCardContent(s: MarketingSample): SampleCardContent {
  return { verdict: s.verdict, number: s.number, numberCaption: s.numberCaption, reason: s.reason, next: s.next, confidence: s.confidence };
}

/**
 * The four parts and the confidence score, as they stand on the sheet
 * (cards/cards.css). The figure is on drums, the score on a gauge.
 *
 * `play` (verdict chapter only): the drums turn and the needle swings once,
 * when first seen. Never in the interactive demo (D10): a live result must
 * read at once.
 */
export function SampleCardParts({ data, compact = false, play = false }: { data: SampleCardContent; compact?: boolean; play?: boolean }) {
  const refused = data.confidence === null;
  return (
    <div className={compact ? "parts--compact" : undefined}>
      <span className="parts__label">Verdict</span>
      <p className="parts__verdict">{data.verdict}</p>

      <div className="mt-5">
        <span className="parts__label">The number</span>
        <p className="parts__drums">
          <DrumNumber value={data.number} label={refused ? data.numberCaption : undefined} play={play} />
        </p>
        <p className="parts__caption" aria-hidden={refused || undefined}>
          {data.numberCaption}
        </p>
      </div>

      <hr className="groove my-6" />

      <div className="parts__pair">
        <div>
          <span className="parts__label">The reason</span>
          <p className="parts__text">{data.reason}</p>
        </div>
        <div>
          <span className="parts__label">The next step</span>
          <p className="parts__text">{data.next}</p>
        </div>
      </div>

      <hr className="groove my-6" />

      <div className="parts__foot">
        {data.confidence === null ? null : <Dial value={data.confidence} />}
        <div>
          <span className="parts__label">Confidence</span>
          {data.confidence === null ? (
            <p className="parts__text" style={{ fontWeight: 600 }}>
              {data.confidenceNote}
            </p>
          ) : (
            <>
              <p aria-hidden="true" style={{ fontFamily: F.display, fontSize: "30px", fontWeight: 700, lineHeight: 1.2, fontVariantNumeric: "lining-nums" }}>
                {data.confidence}%
              </p>
              <p className="mt-1" style={{ fontFamily: F.sans, fontSize: "13px", lineHeight: 1.5, color: "#4a4038" }}>
                Below a set minimum, the card is designed to give no verdict at all.
              </p>
            </>
          )}
        </div>
        {refused ? null : <Seal />}
      </div>
    </div>
  );
}
