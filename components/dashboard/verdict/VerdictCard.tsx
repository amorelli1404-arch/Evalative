"use client";

/**
 * components/dashboard/verdict/VerdictCard.tsx
 *
 * The verdict itself: Buy, Investigate or Pass, the score behind it on a
 * straight scale with its three bands, one plain sentence, and the next step
 * worth taking. How reliable the figures are is a separate card, because a
 * high score says nothing about the quality of the data under it.
 */

import { ASSESSMENT_THRESHOLDS } from "../../../lib/workspaceAnalytics";
import { NEXT_ACTION_LABEL } from "../../../lib/verdictSensitivity";
import { VERDICT_WORD, startingRentSentence, verdictCapSentence } from "../../../lib/verdictCopy";
import AnimatedNumber from "../AnimatedNumber";
import { useAssumptions } from "../AssumptionsContext";
import { Card, SecondaryButton } from "../cards";
import { COLORS, TINT, TYPE } from "../theme";
import { formatCurrency } from "../ui";
import type { TabKey } from "../PremiumDashboard";
import type { WorkspaceMetrics } from "../useWorkspaceMetrics";
import { useOpenProperty } from "../workspace/useOpenProperty";
import { RATING_COPY } from "./copy";

const BANDS = [
  { from: 0, to: ASSESSMENT_THRESHOLDS.hold, label: VERDICT_WORD.avoid, tint: TINT.claySoft },
  { from: ASSESSMENT_THRESHOLDS.hold, to: ASSESSMENT_THRESHOLDS.buy, label: VERDICT_WORD.hold, tint: TINT.ochreSoft },
  { from: ASSESSMENT_THRESHOLDS.buy, to: 100, label: VERDICT_WORD.buy, tint: TINT.mossSoft },
];

function DecisionScale({ score, color }: { score: number; color: string }) {
  return (
    <div role="img" aria-label={`Score ${score} out of 100. Below ${ASSESSMENT_THRESHOLDS.hold} reads as ${VERDICT_WORD.avoid}, ${ASSESSMENT_THRESHOLDS.buy} and above as ${VERDICT_WORD.buy}.`}>
      <div className="relative flex gap-[2px] w-full" style={{ height: 12 }}>
        {BANDS.map((band, index) => (
          <div
            key={band.label}
            className="ws-print-band"
            style={{ width: `${band.to - band.from}%`, backgroundColor: band.tint, borderRadius: index === 0 ? "6px 0 0 6px" : index === BANDS.length - 1 ? "0 6px 6px 0" : 0 }}
          />
        ))}
        <div className="ws-grow absolute ws-print-mark" style={{ left: `${score}%`, top: -4, width: 4, height: 20, borderRadius: 2, transform: "translateX(-2px)", backgroundColor: color, boxShadow: `0 0 0 2px ${COLORS.paper}` }} />
      </div>
      <div className="flex w-full mt-2" style={{ ...TYPE.source, color: COLORS.inkMuted }}>
        {BANDS.map((band) => (
          <span key={band.label} className={band.to === 100 ? "whitespace-nowrap text-right" : "whitespace-nowrap"} style={{ width: `${band.to - band.from}%` }}>{band.label}</span>
        ))}
      </div>
    </div>
  );
}

export default function VerdictCard({ metrics, onNavigate, className = "" }: { metrics: WorkspaceMetrics; onNavigate: (tab: TabKey) => void; className?: string }) {
  const { assessment, evidence, nextAction } = metrics;
  const rating = RATING_COPY[assessment.rating];
  const { assumptions } = useAssumptions();
  const cap = verdictCapSentence(assessment, useOpenProperty().ownRecord !== null);
  // The starting price is not this home's, so the score on it is shown but not called a verdict.
  const { isStartingPrice, isStartingRent } = evidence;
  const tone = isStartingPrice ? COLORS.inkMuted : rating.color;
  return (
    <Card title="Investment verdict" titleId="assessment-title" headingLevel={2} tag="Estimate" className={className}>
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <span style={{ ...TYPE.heroFigure, fontSize: "clamp(2.25rem, 1.9rem + 1.4vw, 2.75rem)", lineHeight: 1.05, color: tone }}>{isStartingPrice ? "Not yet" : rating.label}</span>
        <span className="tabular-nums" style={{ ...TYPE.stat, color: COLORS.ink }}>
          <AnimatedNumber value={assessment.score} format={(value) => String(Math.round(value))} />
          <span style={{ ...TYPE.body, color: COLORS.inkMuted }}> / 100</span>
        </span>
      </div>
      <p className="mt-2" style={{ ...TYPE.body, lineHeight: 1.5, color: COLORS.ink }}>
        {isStartingPrice ? `This scores the starting price of ${formatCurrency(evidence.askingPrice)}, not this home. Enter the real price before relying on it.` : rating.line}
        {isStartingRent && !isStartingPrice && ` ${startingRentSentence(assumptions.monthlyRent)}`}
        {cap !== null && ` ${cap}`}
      </p>
      <div className="mt-5"><DecisionScale score={assessment.score} color={tone} /></div>
      <div className="mt-5 pt-4" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
        <p style={{ ...TYPE.fieldLabel, color: COLORS.inkMuted }}>Next step</p>
        <p className="mt-1" style={{ ...TYPE.body, fontWeight: 500, lineHeight: 1.5, color: COLORS.ink }}>{nextAction.text}</p>
        <div className="no-print mt-3"><SecondaryButton onClick={() => onNavigate(nextAction.tab)}>{NEXT_ACTION_LABEL[nextAction.kind]}</SecondaryButton></div>
      </div>
    </Card>
  );
}
