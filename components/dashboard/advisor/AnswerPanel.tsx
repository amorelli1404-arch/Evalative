"use client";

/**
 * components/dashboard/advisor/AnswerPanel.tsx
 *
 * One answer, laid out the same way every time: the direct answer, the
 * figures behind it, what is missing, the assumptions with whose they are,
 * how it was worked out, the sources, and where to go next.
 */

import { forwardRef, useId, type ReactNode } from "react";
import type { ParamControl } from "../../../lib/advisor/params";
import type { AdvisorAnswer, AdvisorQuestion, AnswerItem, AnswerSource, AnswerStatus, AssumptionSource, QuestionParams } from "../../../lib/advisor/types";
import type { TabKey } from "../PremiumDashboard";
import { COLORS, SPACE, TYPE } from "../theme";
import { DataTag, DataTable, NumberField, PrimaryButton, SourceLine, SourceNote, StatRow, TextAction, type DataTableColumn } from "../ui";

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

function Part({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id}>
      <h4 id={id} className="mb-3" style={{ ...TYPE.subTitle, color: COLORS.ink }}>{title}</h4>
      {children}
    </section>
  );
}

function Items({ entries }: { entries: AnswerItem[] }) {
  return (
    <ul style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
      {entries.map((entry) => (
        <li key={`${entry.title}-${entry.detail}`} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-3" style={{ borderBottom: `1px solid ${COLORS.hairline}` }}>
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
  if (source.kind === "data" || source.kind === "demo") return <SourceLine source={source.name} asOf={source.asOf} limitation={source.note} isDemo={source.kind === "demo"} />;
  return <SourceNote>{source.name}.{source.note ? ` ${source.note}` : ""}</SourceNote>;
}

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
  onNavigate: (tab: TabKey) => void;
}

function Evidence({ answer }: { answer: AdvisorAnswer }) {
  const isEmpty = !answer.items && !answer.method && [answer.figures, answer.assumptions, answer.sources].every((list) => list.length === 0);
  if (isEmpty) return null;
  return (
    <div className={SPACE.block}>
      {answer.figures.length > 0 && (
        <Part title="The figures">
          {answer.figures.map((figure) => <StatRow key={figure.label} label={figure.label} value={figure.value} strong={figure.isStrong} />)}
        </Part>
      )}
      {answer.items && <Part title={answer.items.title}><Items entries={answer.items.entries} /></Part>}
      {answer.assumptions.length > 0 && (
        <Part title="Assumptions used">
          <DataTable caption="Assumptions used in this answer" columns={ASSUMPTION_COLUMNS} rows={answer.assumptions} rowKey={(row) => row.label} mobile="stack" />
        </Part>
      )}
      {answer.method && <Part title="How it was worked out"><p style={{ ...TYPE.body, color: COLORS.inkMuted }}>{answer.method}</p></Part>}
      {answer.sources.length > 0 && (
        <Part title="Sources">
          <ul className="flex flex-col gap-2">{answer.sources.map((source) => <li key={source.name}><Source source={source} /></li>)}</ul>
        </Part>
      )}
    </div>
  );
}

function NextSteps({ answer, titleOf, onAsk, onNavigate }: Pick<AnswerPanelProps, "answer" | "titleOf" | "onAsk" | "onNavigate">) {
  const [main, ...others] = answer.actions;
  return (
    <div className={SPACE.block}>
      <Part title="Missing or uncertain">
        <ul className="flex flex-col gap-2.5">
          {answer.gaps.map((gap) => <li key={gap} className="pl-3" style={{ ...TYPE.body, color: COLORS.inkMuted, borderLeft: `2px solid ${COLORS.lineStrong}` }}>{gap}</li>)}
        </ul>
      </Part>
      <div className="no-print flex flex-wrap items-center gap-x-6 gap-y-3">
        {main && <PrimaryButton size="sm" onClick={() => onNavigate(main.tab)}>{main.label}</PrimaryButton>}
        {others.map((action) => <TextAction key={action.label} onClick={() => onNavigate(action.tab)}>{action.label}</TextAction>)}
      </div>
      <div className="no-print">
        <Part title="Ask next">
          <ul className="flex flex-col items-start gap-2.5">
            {answer.followUps.map((question) => <li key={question.id}><TextAction className="text-left" onClick={() => onAsk(question)}>{titleOf(question)}</TextAction></li>)}
          </ul>
        </Part>
      </div>
    </div>
  );
}

/** The ref is the answer's heading, which takes focus when a question is asked. */
const AnswerPanel = forwardRef<HTMLHeadingElement, AnswerPanelProps>(function AnswerPanel({ answer, control, onParams, ...next }, headingRef) {
  const note = STATUS_NOTE[answer.status];
  const headingId = useId();
  return (
    <section aria-labelledby={headingId}>
      <div className="pt-8" style={{ borderTop: `1px solid ${COLORS.lineStrong}` }}>
        {answer.isSample && <div className="mb-3"><DataTag kind="Demo data" /></div>}
        <h3 ref={headingRef} id={headingId} tabIndex={-1} style={{ ...TYPE.body, fontWeight: 500, color: COLORS.inkMuted, scrollMarginTop: "6rem" }}>{answer.title}</h3>
        <p className="mt-2 max-w-3xl" style={{ ...TYPE.viewTitle, lineHeight: 1.3, color: COLORS.ink }}>{answer.headline}</p>
        {note && <p className="mt-3" style={{ ...TYPE.caption, color: COLORS.ochre }}>{note}</p>}
        {control && answer.status !== "missing" && (
          <div className="no-print mt-5 max-w-[13rem]">
            {/* A new question starts the field afresh, whatever was half typed in it. */}
            <NumberField key={answer.id} label={control.label} value={control.value} step={control.step} min={control.min} max={control.max} onChange={(value) => onParams(control.toParams(value))} />
          </div>
        )}
      </div>
      <div className="mt-10 grid lg:grid-cols-12 gap-10 lg:gap-14">
        <div className="lg:col-span-7 min-w-0 empty:hidden"><Evidence answer={answer} /></div>
        <div className="lg:col-span-5 min-w-0"><NextSteps answer={answer} {...next} /></div>
      </div>
    </section>
  );
});

export default AnswerPanel;
