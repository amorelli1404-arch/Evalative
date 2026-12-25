"use client";

/**
 * components/dashboard/AnalysisPath.tsx
 *
 * The suggested order for reading a property, on the Overview: seven
 * questions, each with the workspace's current answer and a link to the
 * section behind it. The answers are the same figures those sections show
 * (useWorkspaceMetrics and the shared assumptions); the order and progress
 * come from lib/analysisPath.ts.
 */

import { VIEW_PATH, viewPathProgress, visitedStepKeys, type PathStepKey } from "../../lib/analysisPath";
import { PROJECT_TYPES, calculateProjectROI } from "../../lib/premiumTypes";
import { useAssumptions } from "./AssumptionsContext";
import ProvenanceTag from "./ProvenanceTag";
import { COLORS, TYPE } from "./theme";
import { SectionHeader, formatCurrency, formatEstimate, formatPercent, formatSignedCurrency } from "./ui";
import type { WorkspaceMetrics } from "./useWorkspaceMetrics";
import type { TabKey } from "./PremiumDashboard";

/** The workspace's current one-line answer to each step's question. */
function useStepFindings(metrics: WorkspaceMetrics): Record<PathStepKey, string> {
  const { assumptions } = useAssumptions();
  const { evidence, baseCase, yields } = metrics;
  const bestProject = PROJECT_TYPES.map((type) => calculateProjectROI(type)).sort((a, b) => b.roiPercent - a.roiPercent)[0];

  return {
    valuation:
      evidence.estimatedValue !== null
        ? `Estimated at ${formatEstimate(evidence.estimatedValue)} against ${formatCurrency(evidence.askingPrice)} asked.`
        : "No value estimate is available yet.",
    market:
      evidence.status === "synced"
        ? "Similar listings, the price trend and the neighborhood around this address."
        : evidence.isSampleData
          ? "Example local figures until a real property is connected."
          : "No local figures for this address yet.",
    investment: `${formatSignedCurrency(Math.round(baseCase.monthlyCashFlow))}/mo cash flow, ${baseCase.cashOnCashReturnPercent === null ? "no cash invested" : `${formatPercent(baseCase.cashOnCashReturnPercent)} yearly return on your cash`}.`,
    rental: `${formatCurrency(assumptions.monthlyRent)}/mo rent, a ${yields.grossYieldPercent.toFixed(1)}% return before costs.`,
    renovation: `${bestProject.label} recoups the most: ${bestProject.roiPercent}% at national-average cost.`,
    scenarios: `${formatSignedCurrency(Math.round(baseCase.netProfit))} over ${assumptions.holdingYears} years on the expected case.`,
    reports: "A summary sheet, the full PDF and a printable overview.",
  };
}

interface AnalysisPathProps {
  metrics: WorkspaceMetrics;
  visitedViews: readonly string[];
  onNavigate: (tab: TabKey) => void;
}

export default function AnalysisPath({ metrics, visitedViews, onNavigate }: AnalysisPathProps) {
  const findings = useStepFindings(metrics);
  const progress = viewPathProgress(visitedViews);
  const openedSteps = visitedStepKeys(visitedViews);
  const heading = progress.next === null ? "You have been through every step." : progress.reviewed === 0 ? "Seven questions, in the order worth asking them." : `Next: ${progress.next.label}.`;

  return (
    <section aria-labelledby="analysis-path-title" className="no-print">
      <SectionHeader
        id="analysis-path-title"
        title={heading}
        description={`A suggested order, not a requirement. ${progress.reviewed} of ${progress.total} opened. Each line is where the analysis stands right now.`}
        className="mb-4"
      />
      <ol className="ws-panel overflow-hidden">
        {VIEW_PATH.map((step, i) => {
          const isVisited = openedSteps.includes(step.stepKey);
          const isNext = progress.next?.stepKey === step.stepKey;
          return (
            <li key={step.stepKey} style={{ borderTop: i === 0 ? undefined : `1px solid ${COLORS.hairline}` }}>
              <button type="button" onClick={() => onNavigate(step.tab)} className="ws-row grid w-full grid-cols-[28px_minmax(0,1fr)_auto] items-baseline gap-x-3 gap-y-1 px-4 py-3 text-left md:grid-cols-[28px_minmax(0,5fr)_minmax(0,6fr)_72px] md:px-6">
                <span className="tabular-nums" style={{ ...TYPE.caption, color: isNext ? COLORS.accent : COLORS.inkFaint }}>{i + 1}</span>
                <span style={{ ...TYPE.body, fontWeight: 600, lineHeight: 1.45, color: COLORS.ink }}>
                  {step.question}
                  <span className="block" style={{ ...TYPE.caption, fontWeight: 400, color: COLORS.inkMuted }}>{step.label}</span>
                </span>
                <span className="order-last col-span-2 col-start-2 md:order-none md:col-span-1 md:col-start-auto" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
                  {step.stepKey === "scenarios" && <ProvenanceTag kind="estimate" label="Projection" className="mr-2" />}
                  {findings[step.stepKey]}
                </span>
                <span className="text-right" style={{ ...TYPE.caption, fontWeight: 600, color: isVisited ? COLORS.moss : COLORS.accent }}>{isVisited ? "Opened" : isNext ? "Next" : ""}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
