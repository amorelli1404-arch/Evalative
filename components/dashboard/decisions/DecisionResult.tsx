/**
 * components/dashboard/decisions/DecisionResult.tsx
 *
 * A decision's answer in short, for a card: the better option, how far ahead
 * it is, and the two figures that say the most about it, each marked with
 * what kind of figure it is. Spans only, because the card is a button. Every
 * figure is the one the full analysis shows.
 */

import { mainFigures, type KeyFigure } from "../../../lib/decisionKeyFigures";
import type { DecisionReport } from "../../../lib/decisions";
import FigureMark from "../FigureMark";
import { COLORS, TYPE } from "../theme";
import { formatCurrency } from "../ui";

interface DecisionResultProps {
  report: DecisionReport;
  keyFigures: readonly KeyFigure[];
  /** How the two figures are laid out, when a small screen has no room for them. */
  figuresClassName?: string;
}

export default function DecisionResult({ report, keyFigures, figuresClassName = "grid" }: DecisionResultProps) {
  const isReady = report.status === "ok";
  return (
    <>
      <span className="mt-1 block" style={{ ...TYPE.subTitle, fontSize: "1.25rem", color: isReady ? COLORS.ink : COLORS.ochre }}>{isReady ? report.recommendation : "Needs more information"}</span>
      <span className="block tabular-nums" style={{ ...TYPE.body, lineHeight: 1.4, textWrap: "balance", color: COLORS.inkMuted }}>
        {isReady ? `About ${formatCurrency(report.advantage)} ahead ${report.horizon}` : `${report.missing.length} figure${report.missing.length === 1 ? "" : "s"} missing`}
      </span>
      {isReady && report.isCloseCall && <span className="block" style={{ ...TYPE.body, lineHeight: 1.4, color: COLORS.ochre }}>Close call</span>}
      {isReady && (
        <span className={`mt-2.5 gap-1.5 pt-2.5 ${figuresClassName}`} style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
          {mainFigures(report.id, keyFigures).map(({ label, value, kind }) => (
            <span key={label} className="block" style={{ ...TYPE.body, lineHeight: 1.4 }}>
              <span className="block" style={{ color: COLORS.inkMuted }}>{label}</span>
              <span className="flex flex-wrap items-center gap-x-2.5">
                <span className="tabular-nums" style={{ fontWeight: 600, color: COLORS.ink }}>{value}</span>
                {kind && <FigureMark kind={kind} />}
              </span>
            </span>
          ))}
        </span>
      )}
    </>
  );
}
