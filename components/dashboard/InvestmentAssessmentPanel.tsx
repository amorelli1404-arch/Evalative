"use client";

/**
 * components/dashboard/InvestmentAssessmentPanel.tsx
 *
 * The Overview's decision, in two parts. AssessmentVerdict is the answer: the
 * rating, the score on its gauge and the reliability, on the sheet at the top
 * of the page (PropertyHeader.tsx). The default export is what stands behind
 * it: the three scored factors, and the positives/risks they produced. All
 * from calculateInvestmentAssessment (lib/workspaceAnalytics.ts), which is
 * unit-tested and fed only by the shared assumptions and valuation evidence.
 */

import { ASSESSMENT_THRESHOLDS, type AssessmentRating, type AssessmentReliability, type InvestmentAssessment } from "../../lib/workspaceAnalytics";
import { COLORS, FONT_FAMILY, SHEET } from "./theme";
import { Disclosure, Meter, SectionTitle, plainSentence } from "./ui";
import VerdictDial from "./VerdictDial";

const RATING_COPY: Record<AssessmentRating, { label: string; color: string; line: string }> = {
  buy: { label: "Buy", color: SHEET.moss, line: "The numbers support buying at this price." },
  hold: { label: "Hold", color: SHEET.ochre, line: "Workable, but not compelling at this price. Negotiate, or keep watching." },
  avoid: { label: "Avoid", color: SHEET.clay, line: "At this price the numbers don't support the purchase." },
};

const RELIABILITY_COPY: Record<AssessmentReliability, { label: string; detail: string; color: string }> = {
  high: { label: "High", detail: "Automated valuation confidence of 80% or more.", color: SHEET.moss },
  medium: { label: "Medium", detail: "Automated valuation confidence between 50% and 80%.", color: SHEET.ochre },
  low: { label: "Low", detail: "No automated valuation, or confidence below 50%, so a Buy is capped at Hold.", color: SHEET.clay },
  sample: { label: "Sample data", detail: "Figures use the demonstration property, not a real address.", color: SHEET.ochre },
};

/** The answer, on paper. */
export function AssessmentVerdict({ assessment }: { assessment: InvestmentAssessment }) {
  const rating = RATING_COPY[assessment.rating];
  const reliability = RELIABILITY_COPY[assessment.reliability];
  return (
    <section aria-labelledby="assessment-title" className="ws-verdict">
      <div>
        <h2 id="assessment-title" className="ws-sheet__label">Investment assessment</h2>
        <p className="ws-verdict__word" style={{ color: rating.color }}>
          {rating.label}
        </p>
        <p className="ws-verdict__line">
          {rating.line}
          {assessment.isCapped && " Capped from Buy because the valuation evidence is thin."}
        </p>
        <p className="ws-verdict__trust">
          Valuation reliability: <strong style={{ color: reliability.color }}>{reliability.label}.</strong> {reliability.detail}
        </p>
      </div>
      <VerdictDial score={assessment.score} />
    </section>
  );
}

function FindingList({ title, items, glyph, color, empty }: { title: string; items: string[]; glyph: string; color: string; empty: string }) {
  return (
    <div>
      <SectionTitle className="mb-4">{title}</SectionTitle>
      {items.length === 0 ? (
        <p className="text-[15px] leading-relaxed" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{empty}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {items.map((item) => (
            <li key={item} className="flex gap-3 text-[15px] leading-relaxed" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
              <span aria-hidden="true" className="shrink-0 text-lg font-semibold leading-snug" style={{ fontFamily: FONT_FAMILY.mono, color, width: 14 }}>{glyph}</span>
              {plainSentence(item)}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function InvestmentAssessmentPanel({ assessment }: { assessment: InvestmentAssessment }) {
  return (
    <section aria-label="What the score is made of" className="grid gap-x-14 gap-y-12 lg:grid-cols-12">
      <div className="lg:col-span-7">
        <SectionTitle className="mb-2">What the score is made of</SectionTitle>
        <div>
          {assessment.factors.map((f) => (
            <div key={f.key} className="ws-factor" style={{ borderBottom: `1px solid ${COLORS.hairline}`, fontFamily: FONT_FAMILY.body }}>
              <span className="text-[15px] font-medium" style={{ color: COLORS.ink }}>{f.label}</span>
              <span className="ws-factor__measure text-sm" style={{ color: COLORS.inkMuted }}>{f.measure.replace(/^-/, "−")}</span>
              <div className="ws-factor__bar">
                {f.points === null ? (
                  <span className="text-sm" style={{ color: COLORS.inkMuted }}>Excluded, no data</span>
                ) : (
                  <Meter percent={(f.points / f.maxPoints) * 100} color={COLORS.ink} />
                )}
              </div>
              <span className="text-right text-sm" style={{ color: COLORS.ink }}>
                {f.points === null ? "—" : `${Math.round(f.points)}/${f.maxPoints}`}
              </span>
            </div>
          ))}
        </div>
        <Disclosure summary="How the score is calculated">
          Each factor scores linearly between a floor and a ceiling: price vs. value from 15% above to 15% below the
          estimate (35 pts), cash-on-cash return from −6% to +10% a year (35 pts), gross yield from 3% to 10% (30 pts).
          A factor without data is left out and the rest rescaled to 100. {ASSESSMENT_THRESHOLDS.buy}+ reads as Buy,{" "}
          {ASSESSMENT_THRESHOLDS.hold} to {ASSESSMENT_THRESHOLDS.buy - 1} as Hold, below {ASSESSMENT_THRESHOLDS.hold} as Avoid. These bands
          are Evalative&apos;s own judgment, not a market standard. Change any assumption and the score follows.
        </Disclosure>
      </div>

      <div className="grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1">
        <FindingList title="Working against it" items={assessment.risks} glyph="−" color={COLORS.clay} empty="No material risks flagged at these numbers." />
        <FindingList title="Working for it" items={assessment.positives} glyph="+" color={COLORS.moss} empty="Nothing stands out in its favor at these numbers." />
      </div>
    </section>
  );
}
