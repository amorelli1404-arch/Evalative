"use client";

/**
 * components/dashboard/advisor/AnswerPanel.tsx
 *
 * One answer, laid out the same way every time: the direct answer with
 * where to go from it, the figures behind it, the assumptions with whose
 * they are, how it was worked out, the sources, what is missing, and what
 * to ask next.
 */

import { forwardRef, useId } from "react";
import { GO } from "../../../lib/advisor/figures";
import type { ParamControl } from "../../../lib/advisor/params";
import type { AdvisorAnswer, AdvisorQuestion, AnswerAction, AnswerItem, AnswerSource, AnswerStatus, AssumptionSource, QuestionParams } from "../../../lib/advisor/types";
import type { DecisionId } from "../../../lib/decisions";
import { Card, SecondaryButton } from "../cards";
import type { TabKey } from "../PremiumDashboard";
import { StatusDot } from "../states";
import { COLORS, SPACE, TYPE } from "../theme";
import { DataTag, DataTable, NumberField, PrimaryButton, SourceLine, SourceNote, StatRow, TextAction, type DataTableColumn } from "../ui";
import { useWorkspace } from "../workspace/WorkspaceProvider";

const SOURCE_LABEL: Record<AssumptionSource, { label: string; color: string }> = {
  live: { label: "Live data", color: COLORS.moss },
  entered: { label: "Entered by you", color: COLORS.accent },
  question: { label: "From the question", color: COLORS.accent },
  plan: { label: "From your saved plan", color: COLORS.accent },
  starting: { label: "Starting figure", color: COLORS.ochre },
  sample: { label: "Sample figure", color: COLORS.ochre },
  published: { label: "Published average", color: COLORS.slate },
};

const STATUS_NOTE: Record<AnswerStatus, string | null> = {
  answered: null,
  partial: "Partly answered. See what is missing or uncertain.",
  missing: "Not answered yet. Something it needs is missing.",
  locked: "Part of the Max plan.",
};

function Items({ entries }: { entries: AnswerItem[] }) {
  return (
    <ul>
      {entries.map((entry) => (
        <li key={`${entry.title}-${entry.detail}`} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-3" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
          <span className="min-w-0 flex-1 basis-56">
            <span className="block" style={{ ...TYPE.body, fontWeight: 500, color: COLORS.ink }}>{entry.title}</span>
            <span className="block" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{entry.detail}</span>
          </span>
          {entry.value && <span style={{ ...TYPE.figure, fontSize: "0.875rem", color: COLORS.ink }}>{entry.value}</span>}
        </li>
      ))}
    </ul>
  );
}

function Source({ source }: { source: AnswerSource }) {
  if (source.kind === "data") return <SourceLine source={source.name} asOf={source.asOf} limitation={source.note} />;
  const text = <SourceNote>{source.name}.{source.note ? ` ${source.note}` : ""}</SourceNote>;
  // The name is already "Sample figures", so there is no real source to say these do not come from.
  return source.kind === "demo" ? <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1"><DataTag kind="Sample data" />{text}</div> : text;
}

/** Three short columns fit a phone without scrolling. */
const ASSUMPTIONS_MIN_WIDTH_PX = 280;
const ASSUMPTION_COLUMNS: DataTableColumn<AdvisorAnswer["assumptions"][number]>[] = [
  { key: "label", label: "Assumption", isRowHeader: true, cell: (row) => row.label },
  { key: "value", label: "Value", isNumeric: true, cell: (row) => row.value },
  { key: "source", label: "Where it comes from", cell: (row) => <span style={{ color: SOURCE_LABEL[row.source].color }}>{SOURCE_LABEL[row.source].label}</span> },
];

interface AnswerPanelProps {
  answer: AdvisorAnswer;
  /** The field that changes the question's number, for a question with one. */
  control: ParamControl | null;
  onParams: (params: QuestionParams) => void;
  titleOf: (question: AdvisorQuestion) => string;
  onAsk: (question: AdvisorQuestion) => void;
  onNavigate: (tab: TabKey, decision?: DecisionId) => void;
}

function Evidence({ answer }: { answer: AdvisorAnswer }) {
  return (
    <>
      {answer.figures.length > 0 && (
        <Card titleId="answer-figures-title" title="The figures" headingLevel={4}>
          {answer.figures.map((figure) => <StatRow key={figure.label} label={figure.label} value={figure.value} strong={figure.isStrong} />)}
        </Card>
      )}
      {answer.items && <Card titleId="answer-items-title" title={answer.items.title} headingLevel={4}><Items entries={answer.items.entries} /></Card>}
      {answer.assumptions.length > 0 && (
        <Card titleId="answer-assumptions-title" title="Assumptions used" headingLevel={4}>
          <DataTable caption="Assumptions used in this answer" columns={ASSUMPTION_COLUMNS} rows={answer.assumptions} rowKey={(row) => row.label} minWidth={ASSUMPTIONS_MIN_WIDTH_PX} />
        </Card>
      )}
    </>
  );
}

/** How it was worked out and from what, kept together: both are for the reader who wants to check. */
function Working({ answer: { method, sources } }: { answer: AdvisorAnswer }) {
  if (!method && sources.length === 0) return null;
  return (
    <Card titleId="answer-method-title" title={method ? "How it was worked out" : "Sources"} headingLevel={4}>
      {method && <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>{method}</p>}
      {sources.length > 0 && (
        <>
          {method && <h5 className="mt-4 mb-1.5" style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>Sources</h5>}
          <ul className="flex flex-col gap-2">{sources.map((source) => <li key={source.name}><Source source={source} /></li>)}</ul>
        </>
      )}
    </Card>
  );
}

function Gaps({ gaps }: { gaps: AdvisorAnswer["gaps"] }) {
  if (gaps.length === 0) return null;
  return (
    <Card titleId="answer-gaps-title" title="Missing or uncertain" headingLevel={4}>
      <ul className="list-disc pl-5 flex flex-col gap-2" style={{ ...TYPE.body, color: COLORS.inkMuted }}>
        {gaps.map((gap) => <li key={gap}>{gap}</li>)}
      </ul>
    </Card>
  );
}

function AskNext({ answer, titleOf, onAsk }: Pick<AnswerPanelProps, "answer" | "titleOf" | "onAsk">) {
  if (answer.followUps.length === 0) return null;
  return (
    <Card titleId="answer-next-title" title="Ask next" headingLevel={4} className="no-print">
      <ul className="flex flex-col items-start gap-3">
        {answer.followUps.map((question) => <li key={question.id}><TextAction className="text-left" onClick={() => onAsk(question)}>{titleOf(question)}</TextAction></li>)}
      </ul>
    </Card>
  );
}

/** The ref is the answer's heading, which takes focus when a question is asked. */
const AnswerPanel = forwardRef<HTMLHeadingElement, AnswerPanelProps>(function AnswerPanel({ answer, control, onParams, titleOf, onAsk, onNavigate }, headingRef) {
  const note = STATUS_NOTE[answer.status];
  const headingId = useId();
  const { canConnect } = useWorkspace();
  const possible = canConnect ? answer.actions : answer.actions.filter((action) => action.label !== GO.connect.label);
  const [main, ...others]: readonly AnswerAction[] = possible.length === 0 && answer.actions.length > 0 ? [GO.addOwn] : possible;
  return (
    <section aria-labelledby={headingId} className={SPACE.stack}>
      <Card isEmphasised>
        {answer.isSample && <div className="mb-3"><DataTag kind="Sample data" /></div>}
        <h3 ref={headingRef} id={headingId} tabIndex={-1} style={{ ...TYPE.body, fontWeight: 500, color: COLORS.inkMuted, scrollMarginTop: "6rem", outline: "none" }}>{answer.title}</h3>
        <p className="mt-1.5 max-w-3xl break-words" style={{ ...TYPE.sectionTitle, lineHeight: 1.35, color: COLORS.ink }}>{answer.headline}</p>
        {note && <p className="mt-3 flex items-center gap-2" style={{ ...TYPE.caption, color: COLORS.ochre }}><StatusDot color={COLORS.ochre} />{note}</p>}
        <div className="no-print mt-5 flex flex-wrap items-end gap-x-3 gap-y-3">
          {control && answer.status !== "missing" && (
            <div className="w-full sm:w-52 sm:mr-3">
              {/* A new question starts the field afresh, whatever was half typed in it. */}
              <NumberField key={answer.id} label={control.label} value={control.value} step={control.step} min={control.min} max={control.max} onChange={(value) => onParams(control.toParams(value))} />
            </div>
          )}
          {main && <PrimaryButton onClick={() => onNavigate(main.tab, main.decision)}>{main.label}</PrimaryButton>}
          {others.map((action) => <SecondaryButton key={action.label} size="md" onClick={() => onNavigate(action.tab, action.decision)}>{action.label}</SecondaryButton>)}
        </div>
      </Card>
      <div className="grid lg:grid-cols-12 items-start gap-4">
        <div className={`lg:col-span-7 min-w-0 empty:hidden ${SPACE.stack}`}>
          <Evidence answer={answer} />
          <Working answer={answer} />
        </div>
        <div className={`lg:col-span-5 min-w-0 empty:hidden ${SPACE.stack}`}>
          <Gaps gaps={answer.gaps} />
          <AskNext answer={answer} titleOf={titleOf} onAsk={onAsk} />
        </div>
      </div>
    </section>
  );
});

export default AnswerPanel;
