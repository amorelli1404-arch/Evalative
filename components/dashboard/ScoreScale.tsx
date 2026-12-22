// components/dashboard/ScoreScale.tsx
//
// The assessment's score as a figure and as a place on its scale. Avoid, Hold
// and Buy take the room on the line that their thresholds give them
// (ASSESSMENT_THRESHOLDS), so one sees how far the mark is from the next
// verdict. It stands still: the figure is a result, not an event.

import type { CSSProperties } from "react";
import { ASSESSMENT_THRESHOLDS } from "../../lib/workspaceAnalytics";
import { COLORS } from "./theme";

const { hold: HOLD, buy: BUY } = ASSESSMENT_THRESHOLDS;
const ZONES = [
  { name: "Avoid", from: 0, to: HOLD, color: COLORS.clay },
  { name: "Hold", from: HOLD, to: BUY, color: COLORS.ochre },
  { name: "Buy", from: BUY, to: 100, color: COLORS.moss },
];

export default function ScoreScale({ score }: { score: number }) {
  return (
    <div
      className="ws-score"
      role="img"
      aria-label={`Score ${score} out of 100. Below ${HOLD} reads as Avoid, ${HOLD} to ${BUY - 1} as Hold, ${BUY} and more as Buy.`}
    >
      <p className="ws-score__figure" aria-hidden="true">
        {score} <span>of 100</span>
      </p>
      <div className="ws-score__line" aria-hidden="true" style={{ "--score": score } as CSSProperties}>
        {ZONES.map((z) => (
          <span key={z.name} style={{ flexGrow: z.to - z.from, "--zone": z.color } as CSSProperties} data-here={score >= z.from && (score < z.to || z.to === 100) ? "" : undefined}>
            {z.name}
          </span>
        ))}
      </div>
    </div>
  );
}
