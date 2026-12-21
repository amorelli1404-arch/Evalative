import type { CSSProperties, ReactNode } from "react";
import type { MarketingSample, SampleDecision } from "../../lib/marketingSamples";
import { SAMPLE_HOME } from "../../lib/marketingSamples";
import { MARKETING_COLORS as C, MARKETING_FONT as F } from "./tokens";
import { PHOTOS } from "./chapters/photos";
import CountUp from "./motion/CountUp";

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
// living room as the "Choose your decision" chapter. Credits (Unsplash
// License): Cat Han (kitchen), GoodLifeConstruction (farmhouse), Clay Banks
// (living room); see public/hero/CREDITS.md. They are representative only:
// the sample home is not a real address.
const photo = (key: "kitchen" | "farmhouse" | "living", alt: string): SamplePhoto => {
  const p = PHOTOS[key];
  return { src: p.src, width: p.width, height: p.height, fpDesktop: p.fpDesktop, fpMobile: p.fpMobile, alt };
};

export const SAMPLE_PHOTOS: Record<SampleDecision, SamplePhoto> = {
  renovation_evaluation: photo("kitchen", "Representative photo of a light kitchen with a large garden window. It is not the sample home."),
  sell_vs_rent: photo("farmhouse", "Representative photo of a white board-and-batten home with a wooden front door. It is not the sample home."),
  rent_vs_buy: photo("living", "Representative photo of a bright open-plan dining and living room. It is not the sample home."),
};

/** Style props for a next/image showing a SamplePhoto with its focal points (object-cover). */
export function samplePhotoImageProps(p: SamplePhoto): { className: string; style: CSSProperties } {
  return {
    className: "object-cover [object-position:var(--fp-m)] lg:[object-position:var(--fp-d)]",
    style: { "--fp-d": p.fpDesktop, "--fp-m": p.fpMobile } as CSSProperties,
  };
}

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
 * Splits an engine figure such as "71%", "+$41,200" or "12.5%" into a
 * CountUp value, prefix, suffix and decimals. Returns null for anything it
 * cannot reproduce exactly (then the figure renders as plain text).
 */
export function parseSampleFigure(text: string): { value: number; prefix: string; suffix: string; decimals: number } | null {
  const m = /^([+\-\u2212]?\$?)(\d{1,3}(?:,\d{3})*|\d+)(?:\.(\d+))?(%?)$/.exec(text);
  if (!m) return null;
  const decimals = m[3] ? m[3].length : 0;
  const value = Number(`${m[2].replace(/,/g, "")}${m[3] ? `.${m[3]}` : ""}`);
  if (!Number.isFinite(value)) return null;
  const formatted = new Intl.NumberFormat("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(value);
  if (`${m[1]}${formatted}${m[4]}` !== text) return null;
  return { value, prefix: m[1], suffix: m[4], decimals };
}

/**
 * VERDICT / THE NUMBER / THE REASON / THE NEXT STEP / CONFIDENCE.
 * The confidence bar is rendered at its final width on the server, so
 * nobody ever sees a 0% bar before hydration.
 *
 * `countUp` (verdict chapter only, first view of the default tab): THE
 * NUMBER counts up once when it scrolls into view (build-spec §3.4
 * CountUp). The final value is server-rendered and read by screen readers.
 * Never set it in the interactive demo (D10): a form's live result must
 * read instantly.
 */
export function SampleCardParts({ data, compact = false, countUp = false }: { data: SampleCardContent; compact?: boolean; countUp?: boolean }) {
  const refused = data.confidence === null;
  const figure = countUp && !refused ? parseSampleFigure(data.number) : null;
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
          {refused ? (
            <span aria-hidden="true">{data.number}</span>
          ) : figure ? (
            <CountUp
              value={figure.value}
              prefix={figure.prefix}
              suffix={figure.suffix}
              format={{ minimumFractionDigits: figure.decimals, maximumFractionDigits: figure.decimals }}
              srText={data.number}
            />
          ) : (
            data.number
          )}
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
