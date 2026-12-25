/**
 * components/dashboard/decisions/DecisionResult.tsx
 *
 * A decision's answer in short, for a card: the better option, how far ahead
 * it is, and the few figures that explain it, each marked with what kind of
 * figure it is, or once for all when they are all of one kind. Each
 * span is one line of the card (./DecisionRows). Spans only, because the card is a button. Every
 * figure is the one the full analysis shows.
 */

import { answerInWords } from "../../../lib/answerWording";
import { mainFigures, type KeyFigure } from "../../../lib/decisionKeyFigures";
import type { DecisionReport } from "../../../lib/decisions";
import FigureMark from "../FigureMark";
import { COLORS, TYPE } from "../theme";
import { formatCurrency } from "../ui";

interface DecisionResultProps {
  report: DecisionReport;
  keyFigures: readonly KeyFigure[];
  /** When the other option would win, on a card that stands without the full answer. */
  condition?: string | null;
  /** Leaves the figures out on a phone, where they stand in full elsewhere. */
  hidesFiguresOnPhone?: boolean;
}

export default function DecisionResult({ report, keyFigures, condition = null, hidesFiguresOnPhone = false }: DecisionResultProps) {
  const isReady = report.status === "ok";
  const figures = isReady ? mainFigures(report.id, keyFigures) : [];
  const sharedKind = figures.every(({ kind }) => kind === figures[0].kind) ? figures[0]?.kind : undefined;
  const note = figures.find((figure) => figure.note)?.note;
  return (
    <>
      <span className="mt-1 flex flex-wrap items-baseline justify-between gap-x-3">
        <span style={{ ...TYPE.subTitle, fontSize: "1.25rem", color: isReady ? COLORS.ink : COLORS.ochre }}>{isReady ? answerInWords(report) : "Needs more information"}</span>
        {/* On a phone the tag stands beside the answer, to save a line. */}
        {sharedKind && !hidesFiguresOnPhone && <span className="sm:hidden" style={TYPE.body}><FigureMark kind={sharedKind} /></span>}
      </span>
      <span className="block tabular-nums" style={{ ...TYPE.body, lineHeight: 1.4, textWrap: "balance", color: COLORS.inkMuted }}>
        {isReady ? `About ${formatCurrency(report.advantage)} ahead ${report.horizon}` : `${report.missing.length} figure${report.missing.length === 1 ? "" : "s"} missing`}
        {isReady && report.isCloseCall && <span className="block" style={{ color: COLORS.ochre }}>Close call</span>}
        {isReady && condition && <span className="block" style={{ color: COLORS.ink }}>{condition}</span>}
      </span>
      {isReady && (
        <span className={`mt-2 content-start gap-x-3 gap-y-1 pt-2 sm:mt-2.5 sm:gap-y-1.5 sm:pt-2.5 ${hidesFiguresOnPhone ? "hidden sm:grid" : "grid"}`} style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
          {figures.map(({ label, value, kind }) => (
            <span key={label} className="flex items-end justify-between gap-x-3 sm:block" style={{ ...TYPE.body, lineHeight: 1.4 }}>
              <span className="block" style={{ color: COLORS.inkMuted }}>{label}</span>
              <span className="flex shrink-0 flex-wrap items-center gap-x-2.5">
                <span className="tabular-nums" style={{ fontWeight: 600, color: COLORS.ink }}>{value}</span>
                {kind && !sharedKind && <FigureMark kind={kind} />}
              </span>
            </span>
          ))}
          {note && <span className="block" style={{ ...TYPE.body, lineHeight: 1.4, color: COLORS.inkMuted }}>{note}</span>}
        </span>
      )}
      {sharedKind && <span className="mt-1.5 hidden sm:block" style={TYPE.body}><FigureMark kind={sharedKind} /></span>}
    </>
  );
}
