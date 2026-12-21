"use client";

/**
 * components/dashboard/ReportSummarySheet.tsx
 *
 * The one-page summary a report opens with, drawn from the workspace's
 * current figures: verdict, the three headline numbers, the strongest
 * reasons and risks, and the nearest change that would move the verdict.
 * Everything here is read from useWorkspaceMetrics -- the same values the
 * Overview shows -- so the sheet cannot disagree with the analysis.
 */

import { useWorkspace } from "./workspace/WorkspaceProvider";
import { LEVER_COPY, RATING_COPY, RELIABILITY_COPY } from "./InvestmentAssessmentPanel";
import { useAssumptions } from "./AssumptionsContext";
import { COLORS, FONT_FAMILY, SHADOW, TYPE } from "./theme";
import { Eyebrow, formatCurrency, formatEstimate, formatSignedCurrency } from "./ui";
import type { WorkspaceMetrics } from "./useWorkspaceMetrics";

const MAX_FINDINGS = 3;

function formatDate(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

function SheetFigure({ label, value, note, color = COLORS.ink }: { label: string; value: string; note: string; color?: string }) {
  return (
    <div className="py-4 sm:py-0 sm:px-5 first:pt-0 sm:first:pl-0 last:pb-0 sm:last:pr-0">
      <span className="block text-[11px] uppercase mb-1.5" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted, letterSpacing: "0.08em" }}>{label}</span>
      <span className="block tabular-nums" style={{ ...TYPE.stat, color }}>{value}</span>
      <span className="block text-[11px] mt-1.5 leading-snug" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{note}</span>
    </div>
  );
}

function Findings({ title, items, marker, color, empty }: { title: string; items: string[]; marker: string; color: string; empty: string }) {
  return (
    <div>
      <Eyebrow className="mb-3">{title}</Eyebrow>
      {items.length === 0 ? (
        <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{empty}</p>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {items.slice(0, MAX_FINDINGS).map((item) => (
            <li key={item} className="flex gap-2.5 text-sm leading-snug" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
              <span aria-hidden="true" className="shrink-0" style={{ fontFamily: FONT_FAMILY.mono, color }}>{marker}</span>
              {item}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function ReportSummarySheet({ metrics }: { metrics: WorkspaceMetrics }) {
  const { connectedProperty } = useAssumptions();
  const { assessment, evidence, baseCase, verdictChanges } = metrics;
  const { property } = connectedProperty;
  const rating = RATING_COPY[assessment.rating];
  const reliability = RELIABILITY_COPY[assessment.reliability];

  const ownRecord = useWorkspace().records.find((record) => record.isActive && record.status === "own") ?? null;
  const title = property ? property.address_line1 : ownRecord ? ownRecord.title : evidence.isSampleData ? "Sample property" : "Connected property";
  const subtitle = property ? `${property.city}, ${property.state} ${property.zip_code}` : ownRecord ? ownRecord.locality || "Calculated from the figures you saved" : evidence.isSampleData
      ? "Demonstration figures, not a real address"
      : "Its details have not loaded yet.";
  const priceNote = evidence.isPriceFromValuation
    ? "Automated valuation; asking price not entered"
    : evidence.isStartingPrice
      ? "Starting figure, not entered"
      : "Your input";
  const asOf = formatDate(evidence.asOf);
  const valueNote = evidence.isSampleData
    ? "Implied by sample comparables, not a real valuation"
    : evidence.rangeLow !== null && evidence.rangeHigh !== null
      ? `Range ${formatEstimate(evidence.rangeLow)} to ${formatEstimate(evidence.rangeHigh)}`
      : evidence.sourceLabel;
  const cashFlowColor = baseCase.monthlyCashFlow >= 0 ? COLORS.moss : COLORS.clay;

  return (
    <article
      aria-label="Report summary sheet"
      className="ws-enter relative px-6 py-7 sm:px-10 sm:py-10"
      style={{ backgroundColor: COLORS.paper, border: `1px solid ${COLORS.hairline}`, boxShadow: SHADOW.sheet }}
    >
      <span aria-hidden="true" className="absolute left-0 top-0 h-full" style={{ width: 3, backgroundColor: rating.color }} />

      <div className="flex flex-wrap items-baseline justify-between gap-2 pb-5 mb-7" style={{ borderBottom: `1px solid ${COLORS.hairline}` }}>
        <span className="text-[11px] uppercase" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted, letterSpacing: "0.08em" }}>Evalative · Property evaluation</span>
        <span className="text-[11px] uppercase" style={{ fontFamily: FONT_FAMILY.body, color: evidence.isSampleData ? COLORS.ochre : COLORS.inkMuted, letterSpacing: "0.08em" }}>
          {ownRecord ? "Your figures, sample comparables" : evidence.isSampleData ? "Sample data" : asOf ? `Valuation as of ${asOf}` : "Valuation date not available"}
        </span>
      </div>

      <h3 style={{ ...TYPE.viewTitle, color: COLORS.ink }}>{title}</h3>
      <p className="mt-1.5 text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{subtitle}</p>

      <div className="mt-8 flex flex-wrap items-end gap-x-6 gap-y-2">
        <div>
          <Eyebrow className="mb-1">Verdict</Eyebrow>
          <span className="block" style={{ ...TYPE.heroFigure, color: evidence.isStartingPrice ? COLORS.inkMuted : rating.color }}>{evidence.isStartingPrice ? "Enter a price" : rating.label}</span>
        </div>
        <p className="text-sm leading-snug pb-1 max-w-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
          {evidence.isStartingPrice ? "The price is still a starting figure, so a verdict would not be about this home." : (
            <>
              Score {assessment.score}/100 · valuation reliability <span style={{ color: reliability.color }}>{reliability.label.toLowerCase()}</span>
              <span className="block" style={{ color: COLORS.ink }}>{rating.line}</span>
            </>
          )}
        </p>
      </div>

      <div className="mt-8 py-6 grid sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[var(--ws-line)]" style={{ borderTop: `1px solid ${COLORS.hairline}`, borderBottom: `1px solid ${COLORS.hairline}` }}>
        <SheetFigure label="Estimated value" value={evidence.estimatedValue !== null ? formatEstimate(evidence.estimatedValue) : "Not available"} note={valueNote} />
        <SheetFigure label="Asking / purchase price" value={formatCurrency(evidence.askingPrice)} note={priceNote} />
        <SheetFigure label="Monthly cash flow" value={`${formatSignedCurrency(Math.round(baseCase.monthlyCashFlow))}/mo`} note="After mortgage and running costs" color={cashFlowColor} />
      </div>

      <div className="mt-8 grid sm:grid-cols-2 gap-8">
        <Findings title="Strongest reasons" items={assessment.positives} marker="+" color={COLORS.moss} empty="Nothing counts in its favor at these assumptions." />
        <Findings title="Main risks" items={metrics.mainRisks.map((risk) => risk.text)} marker="−" color={COLORS.clay} empty="No specific risks flagged at these assumptions." />
      </div>

      {verdictChanges.length > 0 && (
        <div className="mt-8">
          <Eyebrow className="mb-3">What would change the verdict</Eyebrow>
          <ul className="flex flex-col gap-1.5">
            {verdictChanges.slice(0, MAX_FINDINGS).map((change) => {
              const copy = LEVER_COPY[change.lever];
              return (
                <li key={`${change.lever}-${change.direction}`} className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
                  {copy.label} of <span className="tabular-nums" style={{ fontFamily: FONT_FAMILY.mono }}>{copy.format(change.thresholdValue)}</span> {copy.bound[change.direction]}
                  <span style={{ color: COLORS.inkMuted }}> reads as </span>
                  <span style={{ color: RATING_COPY[change.resultingRating].color }}>{RATING_COPY[change.resultingRating].label}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <p className="mt-9 pt-5 text-[11px] leading-snug" style={{ borderTop: `1px solid ${COLORS.hairline}`, fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
        Estimate only, not an appraisal. Not financial or investment advice.
      </p>
    </article>
  );
}
