/**
 * components/dashboard/decisions/DecisionResult.tsx
 *
 * A decision's answer in short, for a card: the better option, how far ahead
 * it is, and the few figures that explain it, each marked with what kind of
 * figure it is, or once for all when all are sample data. Each
 * span is one line of the card (./DecisionRows). Spans only, because the card is a button. Every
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
  /** Leaves the figures out on a phone, where they stand in full elsewhere. */
  hidesFiguresOnPhone?: boolean;
}

export default function DecisionResult({ report, keyFigures, hidesFiguresOnPhone = false }: DecisionResultProps) {
  const isReady = report.status === "ok";
  const figures = isReady ? mainFigures(report.id, keyFigures) : [];
  const isAllSample = figures.length > 0 && figures.every(({ kind }) => kind === "sample");
  return (
    <>
      <span className="mt-1 block" style={{ ...TYPE.subTitle, fontSize: "1.25rem", color: isReady ? COLORS.ink : COLORS.ochre }}>{isReady ? report.recommendation : "Needs more information"}</span>
      <span className="block tabular-nums" style={{ ...TYPE.body, lineHeight: 1.4, textWrap: "balance", color: COLORS.inkMuted }}>
        {isReady ? `About ${formatCurrency(report.advantage)} ahead ${report.horizon}` : `${report.missing.length} figure${report.missing.length === 1 ? "" : "s"} missing`}
        {isReady && report.isCloseCall && <span className="block" style={{ color: COLORS.ochre }}>Close call</span>}
      </span>
      {isReady && (
        <span className={`mt-2.5 content-start gap-x-3 gap-y-1.5 pt-2.5 ${hidesFiguresOnPhone ? "hidden sm:grid" : "grid grid-cols-2 sm:grid-cols-1"}`} style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
          {figures.map(({ label, value, kind }) => (
            <span key={label} className="block last:odd:col-span-2 last:odd:flex last:odd:flex-wrap last:odd:gap-x-2.5 sm:last:odd:col-span-1 sm:last:odd:block" style={{ ...TYPE.body, lineHeight: 1.4 }}>
              <span className="block" style={{ color: COLORS.inkMuted }}>{label}</span>
              <span className="flex flex-wrap items-center gap-x-2.5">
                <span className="tabular-nums" style={{ fontWeight: 600, color: COLORS.ink }}>{value}</span>
                {kind && !isAllSample && <FigureMark kind={kind} />}
              </span>
            </span>
          ))}
        </span>
      )}
      {isAllSample && <span className={`mt-1.5 ${hidesFiguresOnPhone ? "hidden sm:block" : "block"}`} style={TYPE.body}><FigureMark kind="sample" /></span>}
    </>
  );
}
