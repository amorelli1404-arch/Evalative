"use client";

/**
 * components/dashboard/DecisionReportCard.tsx
 *
 * Renders one DecisionReport (lib/decisions.ts): the answer and how far
 * ahead it is, the two options side by side, where they cross on a chart,
 * three scenarios, then the figures to change, the risks and the
 * assumptions. Layout only -- every figure and sentence comes from the report.
 */

import type { ReactNode } from "react";
import type { DecisionReady, DecisionReport } from "../../lib/decisions";
import LineChart from "./charts/LineChart";
import { COLORS, TYPE } from "./theme";
import { Disclosure, Eyebrow, formatCompactCurrency, formatCurrency, formatSignedCurrency } from "./ui";

type Option = DecisionReady["options"][number];

const RULE = `1px solid ${COLORS.hairline}`;
/** The recommended option draws in the accent; the other in a quiet slate, dashed. */
const OPTION_COLOR = { recommended: COLORS.accent, other: COLORS.slate };

function Unavailable({ report, children }: { report: Extract<DecisionReport, { status: "insufficient_data" }>; children?: ReactNode }) {
  return (
    <article className="ws-panel p-6 md:p-7 flex flex-col" aria-label={report.title}>
      <Eyebrow>{report.title}</Eyebrow>
      <p style={{ ...TYPE.subTitle, color: COLORS.ink }}>{report.question}</p>
      <div className="mt-5 p-4" style={{ borderLeft: `2px solid ${COLORS.ochre}`, backgroundColor: COLORS.ochreSoft }}>
        <p style={{ ...TYPE.body, color: COLORS.ink }}>Not enough information to answer this yet. Still needed:</p>
        <ul className="mt-2 flex flex-col gap-1.5" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
          {report.missing.map((item) => (
            <li key={item} className="flex gap-2"><span aria-hidden="true" style={{ color: COLORS.ochre }}>·</span>{item}</li>
          ))}
        </ul>
      </div>
      {children ? <div className="mt-6">{children}</div> : null}
    </article>
  );
}

function OptionColumn({ option, isRecommended }: { option: Option; isRecommended: boolean }) {
  const rows: [string, string][] = [
    ["Cash up front", formatCurrency(option.initialCapital)],
    ["Paid out over the period", formatCurrency(option.totalCost)],
    ["Monthly cash flow", option.monthlyCashFlow === 0 ? "$0" : formatSignedCurrency(option.monthlyCashFlow)],
  ];
  return (
    <div className="p-4" style={{ backgroundColor: isRecommended ? COLORS.accentSoft : "transparent", border: `1px solid ${isRecommended ? "rgba(79,179,217,0.35)" : COLORS.hairline}`, borderRadius: 3 }}>
      <div className="flex items-center gap-2">
        <span aria-hidden="true" style={{ width: 10, height: 2, backgroundColor: isRecommended ? OPTION_COLOR.recommended : OPTION_COLOR.other }} />
        <span style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>{option.label}</span>
        {isRecommended && <span className="ml-auto" style={{ ...TYPE.fieldLabel, fontSize: "10px", color: COLORS.accent }}>Favoured</span>}
      </div>
      <dl className="mt-3 flex flex-col gap-1.5">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-3">
            <dt style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{label}</dt>
            <dd style={{ ...TYPE.figure, fontSize: "13px", color: COLORS.ink }}>{value}</dd>
          </div>
        ))}
        <div className="flex justify-between gap-3 pt-2 mt-1" style={{ borderTop: RULE }}>
          <dt style={{ ...TYPE.caption, color: COLORS.ink }}>Position at the end</dt>
          <dd style={{ ...TYPE.figure, fontSize: "14px", fontWeight: 600, color: COLORS.ink }}>{formatSignedCurrency(option.endPosition)}</dd>
        </div>
      </dl>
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
    <figure>
      <LineChart
        labels={labels}
        series={lines}
        metric="Position"
        axisCaption={`Position by ${series.axisLabel.toLowerCase()}`}
        formatValue={formatSignedCurrency}
        formatTick={formatCompactCurrency}
        hasZeroLine
      />
      <figcaption className="mt-2" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
        On a shared scale for the two options: the gap between the lines is what matters, and where they cross is the break-even.
      </figcaption>
    </figure>
  );
}

export default function DecisionReportCard({ report, children }: { report: DecisionReport; children?: ReactNode }) {
  if (report.status === "insufficient_data") return <Unavailable report={report}>{children}</Unavailable>;

  const labelOf = (key: string) => report.options.find((option) => option.key === key)?.label ?? key;
  const tone = report.isCloseCall ? COLORS.ochre : COLORS.accent;

  return (
    <article className="ws-panel p-6 md:p-7" aria-label={report.title}>
      <Eyebrow>{report.title}</Eyebrow>
      <p style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{report.question}</p>

      <div className="mt-4 flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h3 style={{ ...TYPE.sectionTitle, color: tone }}>{report.recommendation}</h3>
        <span style={{ ...TYPE.figure, color: COLORS.ink }}>
          {formatCurrency(report.advantage)} ahead {report.horizon}
        </span>
        {report.isCloseCall && (
          <span className="px-2 py-0.5" style={{ ...TYPE.fieldLabel, fontSize: "10px", color: COLORS.ochre, border: `1px solid ${COLORS.ochre}`, borderRadius: 2 }}>Close call</span>
        )}
      </div>
      <p className="mt-3 max-w-prose" style={{ ...TYPE.body, color: COLORS.inkMuted }}>{report.explanation}</p>

      <div className="mt-6 grid sm:grid-cols-2 gap-3">
        {report.options.map((option) => (
          <OptionColumn key={option.key} option={option} isRecommended={option.key === report.recommendedKey} />
        ))}
      </div>

      <div className="mt-7">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 mb-3">
          <Eyebrow className="mb-0">Break-even</Eyebrow>
          <span style={{ ...TYPE.caption, color: COLORS.ink }}>{report.breakEven.sentence}</span>
        </div>
        <BreakEvenChart report={report} />
      </div>

      <div className="mt-7">
        <Eyebrow>Three scenarios</Eyebrow>
        <ul className="grid sm:grid-cols-3" style={{ borderTop: RULE }}>
          {report.scenarios.map((item, index) => (
            <li key={item.case} className="py-3 sm:px-3 sm:first:pl-0" style={{ borderBottom: RULE, borderLeft: index > 0 ? RULE : undefined }}>
              <span className="block" style={{ ...TYPE.fieldLabel, color: COLORS.inkFaint }}>{item.label}</span>
              <span className="block mt-1" style={{ ...TYPE.body, fontWeight: 600, color: item.recommendedKey === report.recommendedKey ? COLORS.ink : COLORS.ochre }}>{labelOf(item.recommendedKey)}</span>
              <span className="block" style={{ ...TYPE.figure, fontSize: "13px", color: COLORS.inkMuted }}>{formatCurrency(item.advantage)} ahead</span>
              <span className="block mt-1.5" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{item.description}</span>
            </li>
          ))}
        </ul>
        <p className="mt-2" style={{ ...TYPE.caption, color: COLORS.inkFaint }}>Scenarios are fixed shifts applied to your own figures, not forecasts.</p>
      </div>

      {children ? (
        <div className="mt-7 pt-6" style={{ borderTop: RULE }}>
          <Eyebrow>Your figures</Eyebrow>
          {children}
        </div>
      ) : null}

      {report.risks.length > 0 ? (
        <div className="mt-7">
          <Eyebrow>Risks to weigh</Eyebrow>
          <ul className="flex flex-col gap-2">
            {report.risks.map((risk) => (
              <li key={risk} className="flex gap-2.5" style={{ ...TYPE.body, color: COLORS.ink }}>
                <span aria-hidden="true" className="mt-2 shrink-0" style={{ width: 5, height: 5, backgroundColor: COLORS.clay, borderRadius: 1 }} />
                {risk}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <Disclosure summary="Assumptions used">
        <ul className="list-disc pl-5 space-y-1">
          {report.assumptions.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </Disclosure>
    </article>
  );
}
