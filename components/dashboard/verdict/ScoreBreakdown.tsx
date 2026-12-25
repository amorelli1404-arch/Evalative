"use client";

/**
 * components/dashboard/verdict/ScoreBreakdown.tsx
 *
 * What the score is made of: each factor with the figure it read, the points
 * it earned out of the points it could have, and whether it helped or hurt.
 * All bars share one length, so their fill compares like with like. The
 * whole score then stands on its scale of three bands.
 */

import { ASSESSMENT_THRESHOLDS, type AssessmentFactor, type AssessmentReason } from "../../../lib/workspaceAnalytics";
import { VERDICT_WORD } from "../../../lib/verdictCopy";
import { Card } from "../cards";
import { COLORS, TYPE } from "../theme";
import { Disclosure, Meter, formatCurrency } from "../ui";
import type { WorkspaceMetrics } from "../useWorkspaceMetrics";
import DecisionScale from "./DecisionScale";
import { RATING_COPY, TOTAL_POINTS } from "./copy";

const STRONG_SHARE = 0.65;
const WEAK_SHARE = 0.35;

/** Same three colors as the verdict bands; the words beside the bar say it too. */
function shareColor(share: number): string {
  if (share >= STRONG_SHARE) return COLORS.moss;
  return share <= WEAK_SHARE ? COLORS.clay : COLORS.ochre;
}

function FactorRow({ factor, reason, isStrongest }: { factor: AssessmentFactor; reason: AssessmentReason | undefined; isStrongest: boolean }) {
  const share = factor.points === null ? 0 : factor.points / factor.maxPoints;
  return (
    <li className="ws-divided py-4 first:pt-0 last:pb-2">
      <div className="flex items-baseline justify-between gap-4">
        <span style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>{factor.label}</span>
        <span className="shrink-0 tabular-nums" style={{ ...TYPE.body, color: COLORS.inkMuted }}>
          {factor.points === null ? "Not scored" : <><span style={{ fontWeight: 600, color: COLORS.ink }}>{Math.round(factor.points)}</span> of {factor.maxPoints}</>}
        </span>
      </div>
      <div className="mt-2"><Meter percent={share * 100} color={shareColor(share)} /></div>
      <p className="mt-2 flex flex-wrap justify-between gap-x-4" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
        <span>{factor.points === null ? "Left out, because there is no data for it. The other parts count for more." : factor.measure}</span>
        {reason && <span>{reason.direction === "for" ? "Lifts the score" : "Pulls the score down"}{isStrongest ? ", the strongest effect" : ""}</span>}
      </p>
    </li>
  );
}

export default function ScoreBreakdown({ metrics, className = "" }: { metrics: WorkspaceMetrics; className?: string }) {
  const { assessment, evidence, rankedReasons } = metrics;
  const { buy, hold } = ASSESSMENT_THRESHOLDS;
  return (
    <Card title="The parts of the score" titleId="score-breakdown-title" description="Each part uses a figure you can check and change." className={className}>
      <ul>
        {assessment.factors.map((factor) => (
          <FactorRow
            key={factor.key}
            factor={factor}
            reason={rankedReasons.find((reason) => reason.factorKey === factor.key)}
            isStrongest={rankedReasons[0]?.factorKey === factor.key}
          />
        ))}
      </ul>
      <div className="mt-5">
        {evidence.isStartingPrice && (
          <p className="mb-4" style={{ ...TYPE.body, color: COLORS.ochre }}>
            This scores the starting price of {formatCurrency(evidence.askingPrice)}, not this home. Enter the real price before relying on it.
          </p>
        )}
        <DecisionScale score={assessment.score} color={evidence.isStartingPrice ? COLORS.inkMuted : RATING_COPY[assessment.rating].color} />
      </div>
      <Disclosure summary="How the score is calculated">
        Each part earns points between a lowest and a highest mark: price vs. value from 15% above to 15% below the estimate (35 points),
        yearly return on your cash from −6% to +10% a year (35 points), return before costs from 3% to 10% (30 points), {TOTAL_POINTS} in all. A factor
        without data is left out and the rest rescaled to 100. {buy}+ reads as {VERDICT_WORD.buy}, {hold} to {buy - 1} as {VERDICT_WORD.hold},
        below {hold} as {VERDICT_WORD.avoid}. These bands are Evalative&apos;s own judgment, not a market standard. Change any figure and the
        score follows.
      </Disclosure>
    </Card>
  );
}
