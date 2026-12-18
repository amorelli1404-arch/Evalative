import type { ReactNode } from "react";
import type { MarketingSample, SampleDecision } from "../../lib/marketingSamples";
import { SAMPLE_HOME } from "../../lib/marketingSamples";
import { MARKETING_COLORS as C, MARKETING_FONT as F } from "./tokens";

/**
 * components/marketing/SampleEvaluations.tsx
 *
 * This used to be a separate "Example verdicts" band. It is now merged into
 * the verdict section (InstantSampleReportPreview.tsx), so this module only
 * holds the content that section and the sample report dialog share:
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
  alt: string;
}

// Photos: Unsplash License. Credits: Michael Brown (@vettexan), John
// Fornander (@johnfo), Bailey Anselme (@pbanselme). They are representative
// only: the sample home is not a real address.
export const SAMPLE_PHOTOS: Record<SampleDecision, SamplePhoto> = {
  renovation_evaluation: {
    src: "https://images.unsplash.com/photo-1757359056339-22968344cce6?auto=format&fit=crop&w=900&q=75",
    alt: "Representative photo of a modern home at dusk. It is not the sample home.",
  },
  sell_vs_rent: {
    src: "https://images.unsplash.com/photo-1613977257363-707ba9348227?auto=format&fit=crop&w=900&q=75",
    alt: "Representative photo of a modern home with a swimming pool. It is not the sample home.",
  },
  rent_vs_buy: {
    src: "https://images.unsplash.com/photo-1558036117-15d82a90b9b1?auto=format&fit=crop&w=900&q=75",
    alt: "Representative photo of a family home at golden hour. It is not the sample home.",
  },
};

const usd = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;

/** "Sample home · $425,000 · 7-year horizon", from the demo assumptions. */
export const SAMPLE_PLACE = `${SAMPLE_HOME.label} · ${usd(SAMPLE_HOME.value)} · ${SAMPLE_HOME.years}-year horizon`;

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

function Part({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-1.5 py-4 sm:grid-cols-[132px_1fr] sm:gap-6" style={{ borderTop: `1px solid ${C.hairlineOnLight}` }}>
      <span style={{ fontFamily: F.mono, fontSize: "12px", fontWeight: 500, letterSpacing: "0.08em", lineHeight: 1.3, textTransform: "uppercase", color: C.goldText, paddingTop: 3 }}>
        {label}
      </span>
      <div>{children}</div>
    </div>
  );
}

/**
 * VERDICT / THE NUMBER / THE REASON / THE NEXT STEP / CONFIDENCE.
 * The confidence bar is rendered at its final width on the server, so
 * nobody ever sees a 0% bar before hydration.
 */
export function SampleCardParts({ data, compact = false }: { data: SampleCardContent; compact?: boolean }) {
  const refused = data.confidence === null;
  return (
    <div>
      <Part label="Verdict">
        <p style={{ fontFamily: F.display, fontSize: compact ? "24px" : "clamp(26px, 1.3rem + 1vw, 34px)", fontWeight: 600, lineHeight: 1.15, color: C.ink, textWrap: "balance" }}>
          {data.verdict}
        </p>
      </Part>
      <Part label="The number">
        <p
          className={refused ? "inline-block" : "key-underline inline-block"}
          style={{
            fontFamily: F.mono,
            fontWeight: 500,
            fontSize: compact ? "36px" : "clamp(2.25rem, 1.8rem + 2vw, 3.5rem)",
            lineHeight: 1,
            letterSpacing: "-0.02em",
            color: refused ? C.inkMuted : C.ink,
            fontVariantNumeric: "lining-nums tabular-nums",
          }}
        >
          {refused ? <span aria-hidden="true">{data.number}</span> : data.number}
        </p>
        <p className="mt-4" style={{ fontFamily: F.sans, fontSize: "14px", lineHeight: 1.5, color: C.inkMuted }}>
          {data.numberCaption}
        </p>
      </Part>
      <Part label="The reason">
        <p style={{ fontFamily: F.sans, fontSize: "15px", lineHeight: 1.6, color: C.ink }}>{data.reason}</p>
      </Part>
      <Part label="The next step">
        <p style={{ fontFamily: F.sans, fontSize: "15px", lineHeight: 1.6, color: C.ink }}>{data.next}</p>
      </Part>
      <Part label="Confidence">
        {data.confidence === null ? (
          <p style={{ fontFamily: F.sans, fontSize: "15px", fontWeight: 600, lineHeight: 1.5, color: C.ink }}>{data.confidenceNote}</p>
        ) : (
          <>
            <div className="flex items-center gap-4">
              <div
                className="h-[6px] flex-1 overflow-hidden"
                style={{ backgroundColor: C.goldSoft, borderRadius: 2 }}
                role="img"
                aria-label={`Sample confidence: ${data.confidence} out of 100`}
              >
                <div className="mk-bar h-full" style={{ width: `${data.confidence}%`, backgroundColor: C.gold }} />
              </div>
              <span aria-hidden="true" style={{ fontFamily: F.mono, fontSize: "15px", fontWeight: 500, color: C.ink, fontVariantNumeric: "tabular-nums" }}>
                {data.confidence}%
              </span>
            </div>
            <p className="mt-2" style={{ fontFamily: F.sans, fontSize: "13px", lineHeight: 1.5, color: C.inkMuted }}>
              Below a set minimum, the card is designed to give no verdict at all.
            </p>
          </>
        )}
      </Part>
    </div>
  );
}
