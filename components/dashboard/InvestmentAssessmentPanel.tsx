"use client";

/**
 * components/dashboard/InvestmentAssessmentPanel.tsx
 *
 * The Overview's decision block. Rating, score, reliability, the three
 * scored factors, and the positives/risks they produced -- all from
 * calculateInvestmentAssessment (lib/workspaceAnalytics.ts), which is
 * unit-tested and fed only by the shared assumptions and valuation
 * evidence. Visualised as a linear decision scale rather than a gauge.
 * Below it: the next step, what is missing and the inputs used (VerdictBasis).
 * It closes with what would change the verdict: the nearest price, rent and
 * rate at which the same assessment returns a different rating
 * (lib/verdictSensitivity.ts).
 */

import { ASSESSMENT_MAX_POINTS, ASSESSMENT_THRESHOLDS, type AssessmentRating, type AssessmentReliability, type AssessmentReason, type InvestmentAssessment } from "../../lib/workspaceAnalytics";
import { SENSITIVITY_RANGE, type VerdictChange } from "../../lib/verdictSensitivity";
import AnimatedNumber from "./AnimatedNumber";
import { COLORS, FONT_FAMILY, TINT, TYPE } from "./theme";
import { Disclosure, Eyebrow, Meter, formatCurrency } from "./ui";
import VerdictBasis from "./VerdictBasis";
import type { TabKey } from "./PremiumDashboard";
import { VERDICT_CAP_NOTE, VERDICT_LINE, VERDICT_WORD, verdictCapSentence } from "../../lib/verdictCopy";
import type { WorkspaceMetrics } from "./useWorkspaceMetrics";
import { useOpenProperty } from "./workspace/useOpenProperty";

const REASONS_SHOWN = 3;
const TOTAL_POINTS = Object.values(ASSESSMENT_MAX_POINTS).reduce((sum, points) => sum + points, 0);
const OWN_RELIABILITY_DETAIL = "Your price is compared with sample comparables, not real homes nearby.";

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

function DecisionScale({ score, color }: { score: number; color: string }) {
  const zones = [
    { from: 0, to: ASSESSMENT_THRESHOLDS.hold, label: VERDICT_WORD.avoid, tint: TINT.claySoft },
    { from: ASSESSMENT_THRESHOLDS.hold, to: ASSESSMENT_THRESHOLDS.buy, label: VERDICT_WORD.hold, tint: TINT.ochreSoft },
    { from: ASSESSMENT_THRESHOLDS.buy, to: 100, label: VERDICT_WORD.buy, tint: TINT.mossSoft },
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
          <div key={z.label} className="ws-print-band" style={{ width: `${z.to - z.from}%`, backgroundColor: z.tint, borderRight: z.to < 100 ? `1px solid ${COLORS.canvas}` : undefined }} />
        ))}
        <div className="absolute ws-print-mark" style={{ left: `${score}%`, top: -6, width: 2, height: 22, transform: "translateX(-1px)", backgroundColor: color }} />
      </div>
      <div className="flex w-full mt-2 text-[11px] uppercase" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted, letterSpacing: "0.08em" }}>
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

const formatRate = (value: number) => `${value.toFixed(3).replace(/0$/, "")}%`;

export const LEVER_COPY: Record<VerdictChange["lever"], { label: string; format: (value: number) => string; bound: Record<VerdictChange["direction"], string> }> = {
  price: { label: "Purchase price", format: formatCurrency, bound: { improves: "or less", weakens: "or more" } },
  rent: { label: "Monthly rent", format: (v) => `${formatCurrency(v)}/mo`, bound: { improves: "or more", weakens: "or less" } },
  rate: { label: "Mortgage rate", format: formatRate, bound: { improves: "or lower", weakens: "or higher" } },
};

function distance(change: VerdictChange): string {
  const gap = Math.abs(change.thresholdValue - change.currentValue);
  const sign = change.thresholdValue > change.currentValue ? "+" : "−";
  if (change.lever === "rate") return `${sign}${gap.toFixed(3).replace(/0$/, "")} points from ${change.currentValue.toFixed(2)}%`;
  const percent = change.currentValue > 0 ? ` (${sign}${((gap / change.currentValue) * 100).toFixed(1)}%)` : "";
  return `${sign}${formatCurrency(gap)}${percent} from ${LEVER_COPY[change.lever].format(change.currentValue)}`;
}

function ChangeList({ title, changes, empty }: { title: string; changes: VerdictChange[]; empty: string }) {
  return (
    <div>
      <Eyebrow className="mb-3">{title}</Eyebrow>
      {changes.length === 0 ? (
        <p className="text-sm leading-snug" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{empty}</p>
      ) : (
        <ul style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
          {changes.map((change) => {
            const copy = LEVER_COPY[change.lever];
            const result = RATING_COPY[change.resultingRating];
            return (
              <li key={change.lever} className="grid grid-cols-12 items-baseline gap-x-3 gap-y-0.5 py-3" style={{ borderBottom: `1px solid ${COLORS.hairline}` }}>
                <span className="col-span-12 sm:col-span-3 text-xs" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{copy.label}</span>
                <span className="col-span-8 sm:col-span-6">
                  <span className="block text-base tabular-nums" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 600, color: COLORS.ink }}>
                    <AnimatedNumber value={change.thresholdValue} format={copy.format} /> {copy.bound[change.direction]}
                  </span>
                  <span className="block text-[11px] mt-0.5" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.inkMuted }}>{distance(change)}</span>
                </span>
                <span className="col-span-4 sm:col-span-3 text-xs text-right" style={{ fontFamily: FONT_FAMILY.body, color: result.color }}>
                  reads as {result.label}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function VerdictChanges({ assessment, changes, isOwnFigures }: { assessment: InvestmentAssessment; changes: VerdictChange[]; isOwnFigures: boolean }) {
  const improving = changes.filter((c) => c.direction === "improves");
  const weakening = changes.filter((c) => c.direction === "weakens");
  const { price, rent, rate } = SENSITIVITY_RANGE;
  const range = `${price.maxPercent}% on price, ${rent.maxPercent}% on rent or ${rate.maxPoints} points on the rate`;
  const improveEmpty =
    assessment.rating === "buy"
      ? "Already the top rating."
      : assessment.isCapped
        ? assessment.reliability === "sample"
          ? "The numbers already score as a Buy. Connecting a real property lifts the cap."
          : "The numbers already score as a Buy. Only stronger valuation evidence lifts the cap."
        : `No single move within ${range} lifts it.`;
  const weakenEmpty = assessment.rating === "avoid" ? "Already the lowest rating." : `No single move within ${range} drops it.`;

  return (
    <section aria-labelledby="verdict-changes-title" className="mt-12 pt-10" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
      <div className="grid lg:grid-cols-12 gap-8 lg:gap-14">
        <div className="lg:col-span-4">
          <Eyebrow>Sensitivity</Eyebrow>
          <h3 id="verdict-changes-title" style={{ ...TYPE.subTitle, color: COLORS.ink }}>
            What would change the verdict.
          </h3>
          <p className="text-sm mt-3 leading-relaxed" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
            Each line moves one input and holds everything else, then re-runs the same assessment. These are the nearest
            values at which the rating changes, not forecasts.
          </p>
          {isOwnFigures && (
            <p className="mt-3" style={{ ...TYPE.caption, color: COLORS.ochre }}>
              {ASSESSMENT_MAX_POINTS.valuation} of the {TOTAL_POINTS} points compare your price with sample comparables, so the values here, the price above all, are illustrative.
            </p>
          )}
        </div>
        <div className="lg:col-span-8 grid sm:grid-cols-2 gap-8">
          <ChangeList title="Would improve it" changes={improving} empty={improveEmpty} />
          <ChangeList title="Would weaken it" changes={weakening} empty={weakenEmpty} />
        </div>
      </div>
    </section>
  );
}

/** The factors that moved the score furthest from neutral, whichever way they point. */
function StrongestReasons({ reasons }: { reasons: AssessmentReason[] }) {
  return (
    <div>
      <Eyebrow className="mb-3">{reasons.length < REASONS_SHOWN ? `Strongest reasons · only ${reasons.length} could be scored` : "Three strongest reasons"}</Eyebrow>
      <ol className="flex flex-col gap-2.5">
        {reasons.map((reason) => {
          const isFor = reason.direction === "for";
          return (
            <li key={reason.factorKey} className="flex gap-3 text-sm leading-snug" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
              <span aria-hidden="true" style={{ fontFamily: FONT_FAMILY.mono, color: isFor ? COLORS.moss : COLORS.clay, width: 10, flexShrink: 0 }}>{isFor ? "+" : "−"}</span>
              <span><span className="sr-only">{isFor ? "For: " : "Against: "}</span>{reason.text}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

interface InvestmentAssessmentPanelProps {
  metrics: WorkspaceMetrics;
  onNavigate: (tab: TabKey) => void;
}

export default function InvestmentAssessmentPanel({ metrics, onNavigate }: InvestmentAssessmentPanelProps) {
  const { assessment, verdictChanges, strongestReasons, mainRisks, missingInformation, verdictAssumptions, nextAction } = metrics;
  const rating = RATING_COPY[assessment.rating];
  const reliability = RELIABILITY_COPY[assessment.reliability];
  const isOwnFigures = useOpenProperty().ownRecord !== null;

  return (
    <div>
    <section aria-labelledby="assessment-title" className="grid lg:grid-cols-12 gap-10 lg:gap-14">
      <div className="lg:col-span-5">
        <Eyebrow>Investment assessment</Eyebrow>
        <h2 id="assessment-title" className="sr-only">Investment assessment</h2>
        <div className="flex items-baseline gap-4">
          <span
            style={{ ...TYPE.heroFigure, fontSize: "clamp(2.5rem, 2rem + 2.2vw, 3.75rem)", lineHeight: 1, color: rating.color }}
          >
            {rating.label}
          </span>
          <span style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.inkMuted }} className="text-sm">
            {assessment.score}/100
          </span>
        </div>
        <p className="mt-3 text-base leading-snug max-w-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
          {metrics.evidence.isStartingPrice ? `This scores the starting price of ${formatCurrency(metrics.evidence.askingPrice)}, not this home. Enter the real price before relying on it.` : rating.line}
          {verdictCapSentence(assessment) !== null && ` ${verdictCapSentence(assessment)}`}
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
        <p className="mt-1 text-[11px]" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{isOwnFigures ? OWN_RELIABILITY_DETAIL : reliability.detail}</p>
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
            {ASSESSMENT_THRESHOLDS.hold}–{ASSESSMENT_THRESHOLDS.buy - 1} as {VERDICT_WORD.hold}, below {ASSESSMENT_THRESHOLDS.hold} as {VERDICT_WORD.avoid}. These bands
            are Evalative&apos;s own judgment, not a market standard — change any assumption and the score follows.
          </Disclosure>
        </div>

        <div className="grid sm:grid-cols-2 gap-8">
          <StrongestReasons reasons={strongestReasons} />
          <FindingList title="Main risks" items={mainRisks.map((risk) => risk.text)} glyph="−" color={COLORS.clay} empty="No material risks flagged at these numbers." />
          {assessment.positives.length > 0 && <FindingList title="Working for it" items={assessment.positives} glyph="+" color={COLORS.moss} empty="" />}
        </div>
      </div>
    </section>
    <VerdictBasis nextAction={nextAction} missing={missingInformation} assumptions={verdictAssumptions} onNavigate={onNavigate} />
    <VerdictChanges assessment={assessment} changes={verdictChanges} isOwnFigures={isOwnFigures} />
    </div>
  );
}
