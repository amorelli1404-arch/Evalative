"use client";

/**
 * components/dashboard/DecisionReportCard.tsx
 *
 * Renders one DecisionReport (lib/decisions.ts): the recommendation, the two
 * options side by side, the break-even point, three scenarios, and the
 * assumptions and risks. Layout only -- every figure and sentence comes from
 * the report. Built from ui.tsx primitives and theme tokens so it can be
 * restyled without touching the calculation.
 */

import type { ReactNode } from "react";
import type { DecisionReady, DecisionReport } from "../../lib/decisions";
import { COLORS, FONT_FAMILY } from "./theme";
import { Disclosure, Eyebrow, Panel, StatRow, formatCurrency, formatSignedCurrency } from "./ui";

function Unavailable({ report, children }: { report: Extract<DecisionReport, { status: "insufficient_data" }>; children?: ReactNode }) {
  return (
    <Panel>
      <Eyebrow className="mb-3">{report.title}</Eyebrow>
      <p className="text-sm mb-2" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
        Not enough information to answer this yet. Still needed:
      </p>
      <ul className="text-sm list-disc pl-5 mb-4" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
        {report.missing.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      {children}
    </Panel>
  );
}

function OptionColumn({ option, isRecommended }: { option: DecisionReady["options"][number]; isRecommended: boolean }) {
  return (
    <div>
      <div className="text-sm mb-1" style={{ fontFamily: FONT_FAMILY.body, fontWeight: 600, color: isRecommended ? COLORS.moss : COLORS.ink }}>
        {option.label}
        {isRecommended ? " (recommended)" : ""}
      </div>
      <StatRow label="Cash needed up front" value={formatCurrency(option.initialCapital)} />
      <StatRow label="Paid out over the period" value={formatCurrency(option.totalCost)} />
      <StatRow label="Monthly cash flow" value={option.monthlyCashFlow === 0 ? "$0" : formatSignedCurrency(option.monthlyCashFlow)} />
      <StatRow label="Position at the end" value={formatSignedCurrency(option.endPosition)} strong />
    </div>
  );
}

export default function DecisionReportCard({ report, children }: { report: DecisionReport; children?: ReactNode }) {
  if (report.status === "insufficient_data") return <Unavailable report={report}>{children}</Unavailable>;

  const labelOf = (key: string) => report.options.find((option) => option.key === key)?.label ?? key;

  return (
    <Panel>
      <Eyebrow className="mb-1">{report.title}</Eyebrow>
      <p className="text-xs mb-3" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
        {report.question}
      </p>
      <div className="text-2xl mb-1" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 600, letterSpacing: "-0.02em", color: COLORS.moss }}>
        {report.recommendation}
      </div>
      <p className="text-sm mb-3 tabular-nums" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.inkMuted }}>
        {formatCurrency(report.advantage)} ahead {report.horizon}
        {report.isCloseCall ? " · close call" : ""}
      </p>
      <p className="text-sm leading-relaxed mb-4" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
        {report.explanation}
      </p>

      {children ? <div className="mb-5">{children}</div> : null}

      <div className="grid sm:grid-cols-2 gap-x-6 gap-y-4 mb-2">
        {report.options.map((option) => (
          <OptionColumn key={option.key} option={option} isRecommended={option.key === report.recommendedKey} />
        ))}
      </div>
      <p className="text-xs mb-5" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
        Position at the end is on a shared scale for the two options; the gap between them is what matters.
      </p>

      <Eyebrow className="mb-1">Break-even</Eyebrow>
      <p className="text-sm mb-5" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
        {report.breakEven.sentence}
      </p>

      <Eyebrow className="mb-1">Three scenarios</Eyebrow>
      <div className="mb-1">
        {report.scenarios.map((item) => (
          <div key={item.case} className="py-2" style={{ borderBottom: `1px solid ${COLORS.hairline}` }}>
            <div className="flex justify-between gap-4 text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
              <span style={{ fontWeight: 600 }}>{item.label}</span>
              <span className="tabular-nums text-right" style={{ fontFamily: FONT_FAMILY.mono }}>
                {labelOf(item.recommendedKey)}, {formatCurrency(item.advantage)} ahead
              </span>
            </div>
            <p className="text-xs mt-0.5" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
              {item.description}
            </p>
          </div>
        ))}
      </div>
      <p className="text-xs mb-5" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
        Scenarios are fixed shifts applied to your own figures, not forecasts.
      </p>

      {report.risks.length > 0 ? (
        <>
          <Eyebrow className="mb-1">Risks to weigh</Eyebrow>
          <ul className="text-sm list-disc pl-5 space-y-1" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
            {report.risks.map((risk) => (
              <li key={risk}>{risk}</li>
            ))}
          </ul>
        </>
      ) : null}

      <Disclosure summary="Assumptions used">
        <ul className="list-disc pl-5 space-y-1">
          {report.assumptions.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </Disclosure>
    </Panel>
  );
}
