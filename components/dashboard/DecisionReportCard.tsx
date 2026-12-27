"use client";

/**
 * components/dashboard/DecisionReportCard.tsx
 *
 * Renders one DecisionReport (lib/decisions.ts). First what a reader needs:
 * the better option, how far ahead it is, why, what that depends on most
 * (with the point where the answer changes set apart) and what to do next
 * (lib/decisionInsight.ts). Then the key figures, the button that opens them
 * for editing, and the two options side by side with where they cross on a
 * chart. The scenarios, the risks and the assumptions are folded. Layout only
 * -- every figure and sentence comes from the report.
 */

import type { ReactNode } from "react";
import { answerInWords } from "../../lib/answerWording";
import { clientAnswer } from "../../lib/clientWording";
import { formatAxisCurrency } from "../../lib/chartPlot";
import type { KeyFigure } from "../../lib/decisionKeyFigures";
import { ANSWER_LABELS, influenceLine, type DecisionInsight } from "../../lib/decisionInsight";
import type { DecisionReady, DecisionReport, DecisionUnavailable } from "../../lib/decisions";
import { Notice, StatGrid, StatTile } from "./cards";
import LineChart from "./charts/LineChart";
import EditFigures from "./decisions/EditFigures";
import KeyFigures from "./decisions/KeyFigures";
import Term from "./Term";
import { COLORS, TYPE } from "./theme";
import { Disclosure, Eyebrow, Td, Th, formatCompactCurrency, formatCurrency, formatSignedCurrency } from "./ui";

type Option = DecisionReady["options"][number];

const RULE = `1px solid ${COLORS.hairline}`;
/** The recommended option draws in the accent; the other in a quiet slate, dashed. */
const OPTION_COLOR = { recommended: COLORS.accent, other: COLORS.slate };
const CARD = "ws-panel p-4 md:p-5 flex flex-col gap-5";

function Heading({ children }: { children: ReactNode }) {
  return <h4 className="mb-3" style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>{children}</h4>;
}

const NO_ANSWER = "Not enough information to answer this yet.";

function Unavailable({ report, hasQuestion }: { report: DecisionUnavailable; hasQuestion: boolean }) {
  return (
    <>
      {hasQuestion && (
        <div>
          <Eyebrow>{report.title}</Eyebrow>
          <h3 style={{ ...TYPE.sectionTitle, color: COLORS.ink }}>{report.question}</h3>
        </div>
      )}
      <Notice tone="warning" title={`${NO_ANSWER} Still needed:`}>
        <ul className="list-disc pl-4 space-y-1">{report.missing.map((item) => <li key={item}>{item}</li>)}</ul>
      </Notice>
    </>
  );
}

/** One of the three things under the answer. */
function Point({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt style={{ ...TYPE.fieldLabel, color: COLORS.inkMuted }}>{title}</dt>
      <dd className="mt-1" style={{ ...TYPE.body, color: COLORS.ink }}>{children}</dd>
    </div>
  );
}

/** Where the other option takes over, set apart so that nobody takes the answer for certain. */
function TurningPoint({ children }: { children: ReactNode }) {
  return (
    <p className="mt-2.5 px-3 py-2" style={{ fontWeight: 600, backgroundColor: COLORS.inset, border: `1px solid ${COLORS.lineStrong}`, borderRadius: "var(--ws-radius)" }}>
      {children}
    </p>
  );
}

interface AnswerProps {
  report: DecisionReady;
  insight: DecisionInsight;
  hasQuestion: boolean;
  /** The answer in a few words, where it is said to somebody else than the public tour's reader. */
  words?: string;
}

/** The answer on its own. The homepage's quick tour shows this same part. */
export function Answer({ report, insight, hasQuestion, words = answerInWords(report) }: AnswerProps) {
  return (
    <div data-guide="answer">
      {hasQuestion && (
        <div className="mb-4">
          <Eyebrow>{report.title}</Eyebrow>
          <p style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{report.question}</p>
        </div>
      )}
      {/* Said again as the reader changes a figure, once they pause. */}
      <div role="status" aria-atomic="true">
        <p style={{ ...TYPE.fieldLabel, color: COLORS.inkMuted }}>{ANSWER_LABELS.option}</p>
        <div className="mt-1 flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <h3 style={{ ...TYPE.figureLarge, color: report.isCloseCall ? COLORS.ochre : COLORS.accent }}>{words}</h3>
          <p style={{ ...TYPE.subTitle, fontVariantNumeric: "tabular-nums", color: COLORS.ink }}>About {formatCurrency(report.advantage)} ahead {report.horizon}</p>
          {report.isCloseCall && <span className="px-2" style={{ ...TYPE.fieldLabel, color: COLORS.ochre, border: `1px solid ${COLORS.ochre}`, borderRadius: 6 }}>Close call</span>}
        </div>
      </div>
      <p className="mt-2 max-w-3xl" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
        {report.isCloseCall ? "An estimate. The two are so close that a small change in the figures could turn it around." : "An estimate from these figures. Change one, and it is worked out again."}
      </p>
      <dl className="mt-4 grid gap-x-8 gap-y-4 pt-4 lg:grid-cols-3" style={{ borderTop: RULE }}>
        <Point title={ANSWER_LABELS.reason}>{insight.reason}</Point>
        <Point title={ANSWER_LABELS.influence}>
          {influenceLine(insight)} {insight.canFlip ? <TurningPoint>{insight.dependence}</TurningPoint> : insight.dependence}
        </Point>
        <Point title={ANSWER_LABELS.next}>{insight.nextStep}</Point>
      </dl>
    </div>
  );
}

const OPTION_ROWS: { label: string; value: (option: Option) => string }[] = [
  { label: "Cash up front", value: (option) => formatCurrency(option.initialCapital) },
  { label: "Paid out over the period", value: (option) => formatCurrency(option.totalCost) },
  { label: "Monthly cash flow", value: (option) => (option.monthlyCashFlow === 0 ? "$0" : formatSignedCurrency(option.monthlyCashFlow)) },
];

function OptionTable({ report }: { report: DecisionReady }) {
  const { options, recommendedKey } = report;
  return (
    <div>
      <Heading>The two options</Heading>
      <table className="w-full" style={{ ...TYPE.caption, borderCollapse: "collapse" }}>
        <caption className="sr-only">{report.title}: the two options side by side</caption>
        <thead style={{ verticalAlign: "bottom" }}>
          <tr style={{ borderBottom: `1px solid ${COLORS.lineStrong}` }}>
            <Th><span className="sr-only">Measure</span></Th>
            {options.map((option) => (
              <Th key={option.key} isNumeric>
                {option.key === recommendedKey && <span className="block" style={{ ...TYPE.source, color: COLORS.accent }}>Favored</span>}
                <span style={{ color: COLORS.ink }}>{option.label}</span>
              </Th>
            ))}
          </tr>
        </thead>
        <tbody>
          {OPTION_ROWS.map((row) => (
            <tr key={row.label} style={{ borderBottom: RULE }}>
              <Td isRowHeader>{row.label}</Td>
              {options.map((option) => <Td key={option.key} isNumeric color={COLORS.ink}>{row.value(option)}</Td>)}
            </tr>
          ))}
          <tr style={{ fontWeight: 600 }}>
            <Td isRowHeader><strong style={{ fontWeight: 600 }}>Position at the end</strong></Td>
            {options.map((option) => <Td key={option.key} isNumeric color={COLORS.ink}><strong style={{ fontWeight: 600 }}>{formatSignedCurrency(option.endPosition)}</strong></Td>)}
          </tr>
        </tbody>
      </table>
    </div>
  );
}

/** Both options' end positions along the series; where the lines cross is the break-even. */
function BreakEvenChart({ report }: { report: DecisionReady }) {
  const { series } = report;
  if (series.points.length < 2) return null;
  const [a, b] = report.options;
  const labels = series.points.map((point) => (series.unit === "years" ? `Yr ${point.x}` : formatCompactCurrency(point.x)));
  const lines = [
    { option: a, values: series.points.map((point) => point.a) },
    { option: b, values: series.points.map((point) => point.b) },
  ].map(({ option, values }) => {
    const isRecommended = option.key === report.recommendedKey;
    return { key: option.key, label: option.label, values, color: isRecommended ? OPTION_COLOR.recommended : OPTION_COLOR.other, dashed: !isRecommended };
  });
  return (
    <figure className="mt-3">
      <LineChart
        labels={labels}
        series={lines}
        metric="Position"
        axisCaption={`Position by ${series.axisLabel.toLowerCase()}`}
        formatValue={formatSignedCurrency}
        formatTick={formatAxisCurrency}
        hasZeroLine
        isProjected
        hasTable
        pointName={series.unit === "years" ? "Year" : series.axisLabel}
      />
      <figcaption className="mt-2" style={{ ...TYPE.source, color: COLORS.inkMuted }}>
        On a shared scale for the two options: the gap between the lines is what matters, and where they cross is the break-even.
      </figcaption>
    </figure>
  );
}

function Scenarios({ report }: { report: DecisionReady }) {
  const labelOf = (key: string) => report.options.find((option) => option.key === key)?.label ?? key;
  return (
    <div>
      <StatGrid label="Three scenarios" minWidth={220}>
        {report.scenarios.map((item) => (
          <StatTile
            key={item.case}
            label={item.label}
            tone={item.recommendedKey === report.recommendedKey ? "neutral" : "warning"}
            detail={<><span className="block" style={{ ...TYPE.caption, color: COLORS.ink }}>{formatCurrency(item.advantage)} ahead</span>{item.description}</>}
          >
            {labelOf(item.recommendedKey)}
          </StatTile>
        ))}
      </StatGrid>
      <p className="mt-2" style={{ ...TYPE.source, color: COLORS.inkMuted }}>Scenarios are fixed shifts applied to these figures, not forecasts.</p>
    </div>
  );
}

function Risks({ risks }: Pick<DecisionReady, "risks">) {
  return (
    <div>
      <Heading>Risks to weigh</Heading>
      <ul className="flex flex-col gap-2 max-w-3xl">
        {risks.map((risk) => (
          <li key={risk} className="flex gap-2.5" style={{ ...TYPE.body, color: COLORS.ink }}>
            <span aria-hidden="true" className="mt-[9px] shrink-0 rounded-full" style={{ width: 6, height: 6, backgroundColor: COLORS.clay }} />
            {risk}
          </li>
        ))}
      </ul>
    </div>
  );
}

interface DecisionReportCardProps {
  report: DecisionReport;
  /** Left unread while the report has no answer. */
  insight: DecisionInsight | null;
  /** Off where the page already has the question as its title. */
  hasQuestion?: boolean;
  keyFigures: readonly KeyFigure[];
  /** The figures to change include some nobody has entered yet. */
  isEditNeeded?: boolean;
  /** The form with the figures, where this decision has any of its own. */
  children?: ReactNode;
}

const WHAT_COULD_CHANGE = "What could change this answer: three scenarios and the risks";

/** The numbers behind the answer: the comparison in the open, the rest a press away and on paper. */
function Detail({ report }: { report: DecisionReady }) {
  return (
    <>
      <div className="grid lg:grid-cols-12 gap-5 lg:gap-8 pt-5" style={{ borderTop: RULE }}>
        <div className="lg:col-span-5 min-w-0"><OptionTable report={report} /></div>
        <div data-guide="break-even" className="lg:col-span-7 min-w-0">
          <Heading><Term term="breakEven">Break-even</Term></Heading>
          <p style={{ ...TYPE.caption, color: COLORS.ink }}>{report.breakEven.sentence}</p>
          <BreakEvenChart report={report} />
        </div>
      </div>
      <div style={{ borderTop: RULE }}>
        <Disclosure summary={WHAT_COULD_CHANGE} isOpenInPrint>
          <div className="flex flex-col gap-5 pt-1">
            <Scenarios report={report} />
            {report.risks.length > 0 && <Risks risks={report.risks} />}
          </div>
        </Disclosure>
        <Disclosure summary="How this was worked out: every figure used" isOpenInPrint>
          <ul className="list-disc pl-5 space-y-1">{report.assumptions.map((line) => <li key={line}>{line}</li>)}</ul>
        </Disclosure>
      </div>
    </>
  );
}

/** The figures keep their place with and without an answer, so typing a 0 on the way to another number does not take the field away. */
export default function DecisionReportCard({ report, insight, hasQuestion = true, keyFigures, isEditNeeded = false, children }: DecisionReportCardProps) {
  const isReady = report.status === "ok";
  if (isReady && insight === null) return null;
  return (
    <article className={CARD} aria-label={report.title}>
      {isReady && insight !== null ? <Answer report={report} insight={insight} hasQuestion={hasQuestion} words={clientAnswer(report)} /> : null}
      {report.status === "insufficient_data" ? <Unavailable report={report} hasQuestion={hasQuestion} /> : null}
      {isReady ? <KeyFigures figures={keyFigures} /> : null}
      {children ? <EditFigures isNeeded={isEditNeeded || !isReady}>{children}</EditFigures> : null}
      {isReady ? <Detail report={report} /> : null}
      {/* The answer says itself again as it changes; that it has gone has to be said from here. */}
      <p role="status" className="sr-only">{isReady ? "" : NO_ANSWER}</p>
    </article>
  );
}
