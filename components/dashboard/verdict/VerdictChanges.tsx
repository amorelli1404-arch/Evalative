"use client";

/**
 * components/dashboard/verdict/VerdictChanges.tsx
 *
 * What would change the verdict: the nearest price, rent and rate at which
 * the same assessment returns a different rating (lib/verdictSensitivity.ts).
 */

import { ASSESSMENT_MAX_POINTS, type InvestmentAssessment } from "../../../lib/workspaceAnalytics";
import { SENSITIVITY_RANGE, type VerdictChange } from "../../../lib/verdictSensitivity";
import AnimatedNumber from "../AnimatedNumber";
import { Card } from "../cards";
import { COLORS, TYPE } from "../theme";
import { formatCurrency } from "../ui";
import { LEVER_COPY, RATING_COPY, TOTAL_POINTS } from "./copy";
import { useWorkspace } from "../workspace/WorkspaceProvider";

function distance(change: VerdictChange): string {
  const gap = Math.abs(change.thresholdValue - change.currentValue);
  const sign = change.thresholdValue > change.currentValue ? "+" : "−";
  if (change.lever === "rate") return `${sign}${gap.toFixed(3).replace(/0$/, "")} points from ${change.currentValue.toFixed(2)}%`;
  const percent = change.currentValue > 0 ? ` (${sign}${((gap / change.currentValue) * 100).toFixed(1)}%)` : "";
  return `${sign}${formatCurrency(gap)}${percent} from ${LEVER_COPY[change.lever].format(change.currentValue)}`;
}

/** `isAlone`: the other direction has nothing to list, so the changes sit side by side across the card. */
function ChangeList({ title, changes, empty, isAlone }: { title: string; changes: VerdictChange[]; empty: string; isAlone: boolean }) {
  return (
    <div>
      <p className="mb-1" style={{ ...TYPE.fieldLabel, fontWeight: 600, color: COLORS.inkMuted }}>{title}</p>
      {changes.length === 0 ? (
        <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>{empty}</p>
      ) : (
        <ul className={isAlone ? "grid gap-x-10 md:grid-cols-3" : undefined}>
          {changes.map((change) => {
            const copy = LEVER_COPY[change.lever];
            const result = RATING_COPY[change.resultingRating];
            return (
              <li key={change.lever} className={`ws-divided flex items-start justify-between gap-4 py-3 ${isAlone ? "md:!border-t-0" : ""}`}>
                <span className="min-w-0">
                  <span className="block" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{copy.label}</span>
                  <span className="block tabular-nums" style={{ ...TYPE.subTitle, color: COLORS.ink }}>
                    <AnimatedNumber value={change.thresholdValue} format={copy.format} /> {copy.bound[change.direction]}
                  </span>
                  <span className="block tabular-nums" style={{ ...TYPE.source, color: COLORS.inkMuted }}>{distance(change)}</span>
                </span>
                <span className="shrink-0 pt-5" style={{ ...TYPE.caption, fontWeight: 600, color: result.color }}>reads as {result.label}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

interface VerdictChangesProps {
  assessment: InvestmentAssessment;
  changes: VerdictChange[];
  isOwnFigures: boolean;
}

export default function VerdictChanges({ assessment, changes, isOwnFigures }: VerdictChangesProps) {
  const { canConnect } = useWorkspace();
  const { price, rent, rate } = SENSITIVITY_RANGE;
  const range = `${price.maxPercent}% on price, ${rent.maxPercent}% on rent or ${rate.maxPoints} points on the rate`;
  const cappedNote = assessment.reliability === "sample"
    ? `The numbers already score as a Buy. ${canConnect ? "Connecting a real property lifts the cap." : "The cap is there because the comparables are samples."}`
    : "The numbers already score as a Buy. Only stronger valuation evidence lifts the cap.";
  const improveEmpty = assessment.rating === "buy" ? "Already the top rating." : assessment.isCapped ? cappedNote : `No single move within ${range} lifts it.`;
  const weakenEmpty = assessment.rating === "avoid" ? "Already the lowest rating." : `No single move within ${range} drops it.`;

  const improving = changes.filter((change) => change.direction === "improves");
  const weakening = changes.filter((change) => change.direction === "weakens");
  const isOneSided = (improving.length === 0) !== (weakening.length === 0);

  return (
    <Card
      title="What would change the verdict"
      titleId="verdict-changes-title"
      description="Each line moves one input, holds everything else and runs the same assessment again. These are the nearest values at which the rating changes, not forecasts."
    >
      <div className={isOneSided ? "grid gap-y-4" : "grid sm:grid-cols-2 gap-x-10 gap-y-6"}>
        <ChangeList title="Would improve it" changes={improving} empty={improveEmpty} isAlone={isOneSided} />
        <ChangeList title="Would weaken it" changes={weakening} empty={weakenEmpty} isAlone={isOneSided} />
      </div>
      {isOwnFigures && (
        <p className="mt-4" style={{ ...TYPE.caption, color: COLORS.ochre }}>
          {ASSESSMENT_MAX_POINTS.valuation} of the {TOTAL_POINTS} points compare your price with sample comparables, so the values here, the price above all, are illustrative.
        </p>
      )}
    </Card>
  );
}
