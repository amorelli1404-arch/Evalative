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
import { COLORS, FONT_FAMILY } from "./theme";
import { Eyebrow, formatCurrency, formatEstimate, formatPercent, formatSignedCurrency } from "./ui";
import type { WorkspaceMetrics } from "./useWorkspaceMetrics";
import type { TabKey } from "./PremiumDashboard";

/** One decimal, with a true minus sign to match the currency figures beside it. */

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
        ? "Comparable listings, the price trend and the neighbourhood around this address."
        : evidence.isSampleData
          ? "Illustrative local figures until a real property is connected."
          : "No local figures for this address yet.",
    investment: `${formatSignedCurrency(Math.round(baseCase.monthlyCashFlow))}/mo cash flow, ${baseCase.cashOnCashReturnPercent === null ? "no cash invested" : `${formatPercent(baseCase.cashOnCashReturnPercent)} cash-on-cash`}.`,
    rental: `${formatCurrency(assumptions.monthlyRent)}/mo rent, a ${yields.grossYieldPercent.toFixed(1)}% gross yield.`,
    renovation: `${bestProject.label} recoups the most: ${bestProject.roiPercent}% at national-average cost.`,
    scenarios: `${formatSignedCurrency(Math.round(baseCase.netProfit))} over ${assumptions.holdingYears} years on the base case.`,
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
      <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
        <div>
          <Eyebrow>Analysis path · {progress.reviewed} of {progress.total} opened</Eyebrow>
          <h2 id="analysis-path-title" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 500, fontSize: "1.75rem", lineHeight: 1.15, color: COLORS.ink }}>
            {heading}
          </h2>
        </div>
        <p className="text-sm max-w-sm leading-relaxed" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
          A suggested order, not a requirement. Each line is where the analysis stands right now.
        </p>
      </div>

      <ol className="grid sm:grid-cols-2 lg:grid-cols-4 gap-x-8">
        {VIEW_PATH.map((step, i) => {
          const isVisited = openedSteps.includes(step.stepKey);
          const isNext = progress.next?.stepKey === step.stepKey;
          return (
            <li key={step.stepKey} style={{ borderTop: `1px solid ${isNext ? COLORS.gold : COLORS.hairline}` }}>
              <button type="button" onClick={() => onNavigate(step.tab)} className="ws-row ws-path-step group w-full h-full text-left flex flex-col gap-1.5 pt-4 pb-6 px-1">
                <span className="flex items-center justify-between gap-2 text-[10.5px] uppercase" style={{ fontFamily: FONT_FAMILY.body, letterSpacing: "0.12em", color: isNext ? COLORS.gold : COLORS.inkMuted }}>
                  <span>
                    <span style={{ fontFamily: FONT_FAMILY.mono }}>{String(i + 1).padStart(2, "0")}</span> · {step.label}
                  </span>
                  {isVisited && <span style={{ color: COLORS.moss }}>Opened</span>}
                  {isNext && !isVisited && <span>Next</span>}
                </span>
                <span style={{ fontFamily: FONT_FAMILY.display, fontSize: "1.15rem", lineHeight: 1.2, color: COLORS.ink }}>{step.question}</span>
                <span className="text-xs leading-snug" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{findings[step.stepKey]}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
