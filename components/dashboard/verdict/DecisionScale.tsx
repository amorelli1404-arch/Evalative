/**
 * components/dashboard/verdict/DecisionScale.tsx
 *
 * The score on a straight scale with its three bands: Pass, Investigate, Buy.
 */

import { ASSESSMENT_THRESHOLDS } from "../../../lib/workspaceAnalytics";
import { VERDICT_WORD } from "../../../lib/verdictCopy";
import { COLORS, TINT, TYPE } from "../theme";

const BANDS = [
  { from: 0, to: ASSESSMENT_THRESHOLDS.hold, label: VERDICT_WORD.avoid, tint: TINT.claySoft },
  { from: ASSESSMENT_THRESHOLDS.hold, to: ASSESSMENT_THRESHOLDS.buy, label: VERDICT_WORD.hold, tint: TINT.ochreSoft },
  { from: ASSESSMENT_THRESHOLDS.buy, to: 100, label: VERDICT_WORD.buy, tint: TINT.mossSoft },
];

export default function DecisionScale({ score, color }: { score: number; color: string }) {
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
