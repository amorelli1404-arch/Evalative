"use client";

/**
 * components/dashboard/InvestmentAssessmentPanel.tsx
 *
 * The Overview's decision block. Rating, score, reliability, the three
 * scored factors, and the positives/risks they produced -- all from
 * calculateInvestmentAssessment (lib/workspaceAnalytics.ts), which is
 * unit-tested and fed only by the shared assumptions and valuation
 * evidence. Visualised as a linear decision scale rather than a gauge.
 */

import { ASSESSMENT_THRESHOLDS, type AssessmentRating, type AssessmentReliability, type InvestmentAssessment } from "../../lib/workspaceAnalytics";
import { COLORS, FONT_FAMILY } from "./theme";
import { Disclosure, Eyebrow, Meter } from "./ui";

const RATING_COPY: Record<AssessmentRating, { label: string; color: string; line: string }> = {
  buy: { label: "Buy", color: COLORS.moss, line: "The numbers support buying at this price." },
  hold: { label: "Hold", color: COLORS.ochre, line: "Workable, but not compelling at this price — negotiate, or keep watching." },
  avoid: { label: "Avoid", color: COLORS.clay, line: "At this price the numbers don't support the purchase." },
};

const RELIABILITY_COPY: Record<AssessmentReliability, { label: string; detail: string; color: string }> = {
  high: { label: "High", detail: "Automated valuation confidence of 80% or more.", color: COLORS.moss },
  medium: { label: "Medium", detail: "Automated valuation confidence between 50% and 80%.", color: COLORS.ochre },
  low: { label: "Low", detail: "No automated valuation, or confidence below 50% — a Buy is capped at Hold.", color: COLORS.clay },
  sample: { label: "Sample data", detail: "Figures use the demonstration property, not a real address.", color: COLORS.ochre },
};

function DecisionScale({ score, color }: { score: number; color: string }) {
  const zones = [
    { from: 0, to: ASSESSMENT_THRESHOLDS.hold, label: "Avoid", tint: "rgba(217,120,108,0.22)" },
    { from: ASSESSMENT_THRESHOLDS.hold, to: ASSESSMENT_THRESHOLDS.buy, label: "Hold", tint: "rgba(217,163,90,0.22)" },
    { from: ASSESSMENT_THRESHOLDS.buy, to: 100, label: "Buy", tint: "rgba(127,174,136,0.22)" },
  ];
  return (
    <div className="relative pt-7" role="img" aria-label={`Score ${score} out of 100`}>
      <div
        className="absolute ws-enter"
        style={{ left: `${score}%`, top: 0, transform: "translateX(-50%)", fontFamily: FONT_FAMILY.mono, fontSize: 12, color }}
      >
        {score}
      </div>
      <div className="relative flex w-full" style={{ height: 10 }}>
        {zones.map((z) => (
          <div key={z.label} style={{ width: `${z.to - z.from}%`, backgroundColor: z.tint, borderRight: z.to < 100 ? `1px solid ${COLORS.canvas}` : undefined }} />
        ))}
        <div className="absolute" style={{ left: `${score}%`, top: -6, width: 2, height: 22, transform: "translateX(-1px)", backgroundColor: color }} />
      </div>
      <div className="flex w-full mt-2 text-[10px] uppercase" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted, letterSpacing: "0.14em" }}>
        {zones.map((z) => (
          <span key={z.label} style={{ width: `${z.to - z.from}%` }} className="pl-1">
            {z.label}
          </span>
        ))}
      </div>
    </div>
  );
}

function FindingList({ title, items, glyph, color, empty }: { title: string; items: string[]; glyph: string; color: string; empty: string }) {
  return (
    <div>
      <Eyebrow className="mb-3">{title}</Eyebrow>
      {items.length === 0 ? (
        <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{empty}</p>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {items.map((item) => (
            <li key={item} className="flex gap-3 text-sm leading-snug" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
              <span aria-hidden="true" style={{ fontFamily: FONT_FAMILY.mono, color, width: 10, flexShrink: 0 }}>{glyph}</span>
              {item}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function InvestmentAssessmentPanel({ assessment }: { assessment: InvestmentAssessment }) {
  const rating = RATING_COPY[assessment.rating];
  const reliability = RELIABILITY_COPY[assessment.reliability];

  return (
    <section aria-labelledby="assessment-title" className="grid lg:grid-cols-12 gap-10 lg:gap-14">
      <div className="lg:col-span-5">
        <Eyebrow>Investment assessment</Eyebrow>
        <h2 id="assessment-title" className="sr-only">Investment assessment</h2>
        <div className="flex items-baseline gap-4">
          <span
            style={{ fontFamily: FONT_FAMILY.display, fontWeight: 500, fontSize: "clamp(3.5rem, 2.6rem + 3.5vw, 5.75rem)", lineHeight: 0.95, letterSpacing: "-0.03em", color: rating.color }}
          >
            {rating.label}
          </span>
          <span style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.inkMuted }} className="text-sm">
            {assessment.score}/100
          </span>
        </div>
        <p className="mt-3 text-base leading-snug max-w-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
          {rating.line}
          {assessment.isCapped && " Capped from Buy because the valuation evidence is thin."}
        </p>

        <div className="mt-8 max-w-md">
          <DecisionScale score={assessment.score} color={rating.color} />
        </div>

        <div className="mt-8 flex items-center gap-3 text-xs" style={{ fontFamily: FONT_FAMILY.body }}>
          <span style={{ color: COLORS.inkMuted }}>Valuation reliability</span>
          <span className="inline-flex items-center gap-1.5" style={{ color: reliability.color }}>
            <span aria-hidden="true" className="inline-block rounded-full" style={{ width: 6, height: 6, backgroundColor: reliability.color }} />
            {reliability.label}
          </span>
        </div>
        <p className="mt-1 text-[11px]" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{reliability.detail}</p>
      </div>

      <div className="lg:col-span-7 flex flex-col gap-10">
        <div>
          <Eyebrow className="mb-4">What the score is made of</Eyebrow>
          <div className="flex flex-col">
            {assessment.factors.map((f) => (
              <div key={f.key} className="grid grid-cols-12 items-center gap-3 py-3" style={{ borderBottom: `1px solid ${COLORS.hairline}` }}>
                <span className="col-span-5 sm:col-span-4 text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>{f.label}</span>
                <span className="col-span-7 sm:col-span-3 text-xs text-right sm:text-left" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.inkMuted }}>{f.measure}</span>
                <div className="col-span-9 sm:col-span-4">
                  {f.points === null ? (
                    <span className="text-xs" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>Excluded — no data</span>
                  ) : (
                    <Meter percent={(f.points / f.maxPoints) * 100} thin color={COLORS.ink} />
                  )}
                </div>
                <span className="col-span-3 sm:col-span-1 text-xs text-right" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.inkMuted }}>
                  {f.points === null ? "—" : `${Math.round(f.points)}/${f.maxPoints}`}
                </span>
              </div>
            ))}
          </div>
          <Disclosure summary="How the score is calculated">
            Each factor scores linearly between a floor and a ceiling: price vs. value from 15% above to 15% below the
            estimate (35 pts), cash-on-cash return from −6% to +10% a year (35 pts), gross yield from 3% to 10% (30 pts).
            A factor without data is left out and the rest rescaled to 100. {ASSESSMENT_THRESHOLDS.buy}+ reads as Buy,{" "}
            {ASSESSMENT_THRESHOLDS.hold}–{ASSESSMENT_THRESHOLDS.buy - 1} as Hold, below {ASSESSMENT_THRESHOLDS.hold} as Avoid. These bands
            are Evalative&apos;s own judgment, not a market standard — change any assumption and the score follows.
          </Disclosure>
        </div>

        <div className="grid sm:grid-cols-2 gap-8">
          <FindingList title="Working for it" items={assessment.positives} glyph="+" color={COLORS.moss} empty="Nothing stands out in its favour at these numbers." />
          <FindingList title="Working against it" items={assessment.risks} glyph="−" color={COLORS.clay} empty="No material risks flagged at these numbers." />
        </div>
      </div>
    </section>
  );
}
