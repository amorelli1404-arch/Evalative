"use client";

import { useState, type FocusEvent } from "react";
import { flushSync } from "react-dom";
import type { DecisionId, DecisionReady, DecisionReport } from "../../../lib/decisions";
import { TOUR, TOUR_DECISIONS, TOUR_REPORT_NOTE, leverRange, tourAnswer, tourFigureKind, type TourEdits } from "../../../lib/quickTour";
import { Notice } from "../../dashboard/cards";
import { Answer } from "../../dashboard/DecisionReportCard";
import FigureMark from "../../dashboard/FigureMark";
import { COLORS, TYPE } from "../../dashboard/theme";
import { NumberField, formatCurrency, rangeFill } from "../../dashboard/ui";
import { Icon, type IconName } from "../../dashboard/workspace/icons";
import { useTypedFigures } from "./useTypedFigures";

/**
 * components/marketing/quick-tour/Steps.tsx
 *
 * What the tour's window shows on each of its four steps. The fields, the
 * answer, the marks beside the figures, the notice and the slider are the
 * dashboard's own parts; what they say is worked out in lib/quickTour.ts from
 * the figures on step two.
 */

const DECISION_ICON: Record<DecisionId, IconName> = { rent_vs_buy: "key", sell_vs_rent: "cash", renovate_vs_sell: "home", refinance: "reports" };

interface ChoicesProps {
  chosen: DecisionId;
  onChoose: (id: DecisionId) => void;
}

export function Choices({ chosen, onChoose }: ChoicesProps) {
  return (
    <div role="radiogroup" aria-labelledby="tour-title" className="tour-choices">
      {TOUR_DECISIONS.map(({ id, label }) => (
        <label key={id} className="ws-panel ws-lift tour-choice">
          <input type="radio" name="tour-decision" value={id} checked={id === chosen} onChange={() => onChoose(id)} className="sr-only" />
          <span aria-hidden="true" className="tour-choice__icon" style={{ color: COLORS.accent }}>
            <Icon name={DECISION_ICON[id]} size={22} />
          </span>
          <span style={{ ...TYPE.subTitle, color: COLORS.ink }}>{label}</span>
        </label>
      ))}
    </div>
  );
}

/** What the window is about, and whose figures it stands on. */
function About({ decision, edits }: { decision: DecisionId; edits: TourEdits }) {
  const isUntouched = Object.keys(edits).length === 0;
  return (
    <div className="tour-about" style={TYPE.caption}>
      <span style={{ color: COLORS.inkMuted }}>{TOUR_DECISIONS.find(({ id }) => id === decision)?.label}</span>
      <FigureMark kind={isUntouched ? "sample" : "estimate"} />
    </div>
  );
}

interface FiguresProps {
  decision: DecisionId;
  edits: TourEdits;
  isTyping: boolean;
  onTyped: () => void;
  onChange: (key: string, value: number) => void;
}

export function Figures({ decision, edits, isTyping, onTyped, onChange }: FiguresProps) {
  const { fields, note } = TOUR[decision];
  const { valueOf } = tourAnswer(decision, edits);
  const shown = useTypedFigures(fields.map(({ key }) => valueOf(key)), isTyping, onTyped);
  // Whoever goes to a field does not wait for the rest to be typed. The whole figure is there at once
  // and selected, so that what they type takes its place.
  const finishTyping = ({ target }: FocusEvent) => {
    flushSync(onTyped);
    if (target instanceof HTMLInputElement) target.select();
  };
  return (
    <div role="group" aria-label={TOUR_DECISIONS.find(({ id }) => id === decision)?.label} onFocusCapture={isTyping ? finishTyping : undefined}>
      <div className="tour-fields">
        {fields.map(({ key, label, step, min, max }, index) => (
          <NumberField key={key} label={label} value={shown[index]} step={step} min={min} max={max} onChange={(value) => onChange(key, value)} note={<FigureMark kind={tourFigureKind(decision, key, edits)} />} />
        ))}
      </div>
      {note && <p className="mt-4" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{note}</p>}
    </div>
  );
}

/** A figure was cleared to 0: the dashboard says the same there. */
function StillNeeded({ report }: { report: DecisionReport }) {
  if (report.status === "ok") return null;
  return <Notice tone="warning" title={`Still needed: ${report.missing.join(", ")}`} />;
}

export function Result({ decision, edits }: { decision: DecisionId; edits: TourEdits }) {
  const { report, insight } = tourAnswer(decision, edits);
  return (
    <>
      <About decision={decision} edits={edits} />
      {report.status === "ok" && insight ? <div className="ws-panel tour-answer"><Answer report={report} insight={insight} hasQuestion={false} /></div> : <StillNeeded report={report} />}
    </>
  );
}

function Scenarios({ report }: { report: DecisionReady }) {
  return (
    <ul aria-label="Three scenarios" className="tour-scenarios">
      {report.scenarios.map(({ case: kind, label, recommendedKey, advantage }) => (
        <li key={kind} className="ws-panel">
          <span style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{label}</span>
          <span style={{ ...TYPE.body, fontWeight: 600, color: recommendedKey === report.recommendedKey ? COLORS.ink : COLORS.ochre }}>{report.options.find((option) => option.key === recommendedKey)?.label}</span>
          <span style={{ ...TYPE.caption, color: COLORS.ink }}>{formatCurrency(advantage)} ahead</span>
        </li>
      ))}
    </ul>
  );
}

interface ExploreProps {
  decision: DecisionId;
  edits: TourEdits;
  onChange: (key: string, value: number) => void;
}

export function Explore({ decision, edits, onChange }: ExploreProps) {
  const { lever } = TOUR[decision];
  const { valueOf, report, insight } = tourAnswer(decision, edits);
  const value = valueOf(lever.key);
  // Its ends stay where they were when one arrived, while the figure moves between them.
  const [{ min, max }] = useState(() => leverRange(lever, value));
  return (
    <>
      <label className="tour-lever">
        <span>
          <span style={{ ...TYPE.body, color: COLORS.inkMuted }}>{lever.label}</span>
          <span style={TYPE.source}><FigureMark kind={tourFigureKind(decision, lever.key, edits)} /></span>
        </span>
        <output style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>{lever.say(value)}</output>
        <input type="range" min={min} max={max} step={lever.step} value={value} aria-label={lever.label} aria-valuetext={lever.say(value)} onChange={(event) => onChange(lever.key, Number(event.target.value))} className="ws-range" style={rangeFill(value, min, max)} />
      </label>
      {report.status === "ok" && insight ? (
        <>
          <div className="tour-answer tour-answer--line"><Answer report={report} insight={insight} hasQuestion={false} /></div>
          <Scenarios report={report} />
        </>
      ) : <StillNeeded report={report} />}
      <p className="tour-report" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
        <Icon name="reports" size={20} />
        {TOUR_REPORT_NOTE}
      </p>
    </>
  );
}
