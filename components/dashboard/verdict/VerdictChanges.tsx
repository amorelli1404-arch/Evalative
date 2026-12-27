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
              <li key={change.lever} className={`ws-divided py-3 ${isAlone ? "md:!border-t-0" : ""}`}>
                <span className="min-w-0">
                  <span className="block" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{copy.label}</span>
                  <span className="block tabular-nums" style={{ ...TYPE.stat, lineHeight: 1.3, color: COLORS.ink }}>
                    <AnimatedNumber value={change.thresholdValue} format={copy.format} /> {copy.bound[change.direction]}
                  </span>
                  <span className="block tabular-nums" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{distance(change)}</span>
                </span>
                <span className="mt-1 block" style={{ ...TYPE.body, fontWeight: 600, color: result.color }}>Reads as {result.label}</span>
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
    ? `The numbers are already good enough for a Buy. ${canConnect ? "Connect a real property to see it." : "We don't show it because the comparables are examples."}`
    : "The numbers are already good enough for a Buy. We need better evidence of the property's value to show it.";
  const improveEmpty = assessment.rating === "buy" ? "Already the top rating." : assessment.isCapped ? cappedNote : `No single change of up to ${range} improves it.`;
  const weakenEmpty = `No single change of up to ${range} makes it worse.`;

  const improving = changes.filter((change) => change.direction === "improves");
  const weakening = changes.filter((change) => change.direction === "weakens");
  const isOneSided = assessment.rating === "avoid" || (improving.length === 0) !== (weakening.length === 0);

  return (
    <Card
      title="What would change the verdict"
      titleId="verdict-changes-title"
      headingLevel={2}
      isEmphasised
      description="How far one figure must move, with the rest left alone, before the verdict changes. These are not forecasts."
    >
      <div className={isOneSided ? "grid gap-y-4" : "grid sm:grid-cols-2 gap-x-10 gap-y-6"}>
        <ChangeList title="Would improve it" changes={improving} empty={improveEmpty} isAlone={isOneSided} />
        {assessment.rating !== "avoid" && <ChangeList title="Would weaken it" changes={weakening} empty={weakenEmpty} isAlone={isOneSided} />}
      </div>
      {isOwnFigures && (
        <p className="mt-4" style={{ ...TYPE.caption, color: COLORS.ochre }}>
          {ASSESSMENT_MAX_POINTS.valuation} of the {TOTAL_POINTS} points compare the price with sample comparables, so the values here, the price above all, are only examples.
        </p>
      )}
    </Card>
  );
}
