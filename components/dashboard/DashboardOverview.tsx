"use client";

/**
 * components/dashboard/DashboardOverview.tsx
 *
 * The workspace landing page: property header, investment assessment,
 * the suggested analysis path,
 * the valuation spectrum, the four headline financials, and a ruled list
 * of the deeper decisions with their current read. It summarises; every
 * number links to the section that explains it.
 */

import {
  PROJECT_TYPES,
  calculateProjectROI,
  calculateRentVsBuy,
  calculateScenarioOutcome,
  calculateSellVsRent,
  type VerdictOutcome,
} from "../../lib/premiumTypes";
import AnalysisPath from "./AnalysisPath";
import { useAssumptions } from "./AssumptionsContext";
import FinancialOverview from "./FinancialOverview";
import InvestmentAssessmentPanel from "./InvestmentAssessmentPanel";
import PropertyHeader, { ASSESSMENT_ANCHOR } from "./PropertyHeader";
import { COLORS, FONT_FAMILY, SENTIMENT_STYLE, type VerdictSentiment } from "./theme";
import { Eyebrow, SourceNote, TextAction, formatCurrency, formatSignedCurrency } from "./ui";
import { useWorkspaceMetrics } from "./useWorkspaceMetrics";
import ValuationSpectrum from "./ValuationSpectrum";
import type { PanelProps, TabKey } from "./PremiumDashboard";

const SCENARIO_SENTIMENT: Record<VerdictOutcome, VerdictSentiment> = {
  rent_out: "favorable",
  renovate_now: "favorable",
  hold: "caution",
  wait: "caution",
  sell_now: "unfavorable",
};

interface DecisionRead {
  title: string;
  headline: string;
  detail: string;
  sentiment: VerdictSentiment;
  tab: TabKey;
  locked?: boolean;
}

function Rule() {
  return <hr className="my-14 lg:my-20 border-0" style={{ height: 1, backgroundColor: COLORS.hairline }} />;
}

function useDecisionReads(tier: PanelProps["tier"]): DecisionRead[] {
  const { assumptions, financingInputs, capitalInputs } = useAssumptions();
  const scenario = calculateScenarioOutcome(
    { interestRateDeltaPercent: 0, holdingPeriodYears: assumptions.holdingYears, marketAdjustmentPercent: 0, occupancyRatePercent: 95 },
    financingInputs,
  );
  const bestProject = PROJECT_TYPES.map((type) => calculateProjectROI(type)).sort((a, b) => b.roiPercent - a.roiPercent)[0];

  const reads: DecisionRead[] = [
    {
      title: "If you already own it · hold, rent or sell",
      headline: scenario.verdictLabel,
      detail: `At 95% occupancy and today's rate the property nets ${formatSignedCurrency(scenario.projectedMonthlyNet)}/mo.`,
      sentiment: SCENARIO_SENTIMENT[scenario.verdict],
      tab: "scenario",
    },
    {
      title: "Best-returning renovation",
      headline: `${bestProject.label} · ${bestProject.roiPercent}%`,
      detail: `Recoups about ${formatCurrency(bestProject.valueAdded)} of a ${formatCurrency(bestProject.costEstimate)} national-average cost.`,
      sentiment: bestProject.roiPercent >= 100 ? "favorable" : "caution",
      tab: tier === "max" ? "dynamic_renovation" : "renovation",
    },
  ];

  if (tier === "max") {
    const rentVsBuy = calculateRentVsBuy(capitalInputs);
    const sellVsRent = calculateSellVsRent(capitalInputs);
    reads.push(
      {
        title: `If you would live in it · rent or buy · ${rentVsBuy.confidenceScore}% confidence`,
        headline: rentVsBuy.recommendedAction,
        detail: rentVsBuy.reasoning,
        sentiment: rentVsBuy.recommendedAction === "Buy" ? "favorable" : "caution",
        tab: "capital_decision",
      },
      {
        title: `If you already own it · sell or let it · ${sellVsRent.confidenceScore}% confidence`,
        headline: sellVsRent.recommendedAction,
        detail: sellVsRent.reasoning,
        sentiment: sellVsRent.recommendedAction === "Rent it out" ? "favorable" : "caution",
        tab: "capital_decision",
      },
    );
  } else {
    reads.push({
      title: "Rent vs. buy · Sell vs. rent",
      headline: "Available on Max",
      detail: "Confidence-scored reads on your two biggest capital decisions, from these same numbers.",
      sentiment: "neutral",
      tab: "overview",
      locked: true,
    });
  }
  return reads;
}

function DecisionReads({ reads, onNavigate }: { reads: DecisionRead[]; onNavigate: (tab: TabKey) => void }) {
  return (
    <section aria-labelledby="decisions-title" className="grid lg:grid-cols-12 gap-10 lg:gap-14">
      <div className="lg:col-span-4">
        <Eyebrow>Further decisions</Eyebrow>
        <h2 id="decisions-title" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 500, fontSize: "1.75rem", lineHeight: 1.15, color: COLORS.ink }}>
          The next questions, already answered.
        </h2>
        <p className="text-sm mt-3 leading-relaxed" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
          The verdict above judges this as an investment purchase. Each read here answers a different question — whether
          you would live in it, or already own it — so they can point another way.
        </p>
      </div>
      <ul className="lg:col-span-8" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
        {reads.map((r) => {
          const tone = SENTIMENT_STYLE[r.sentiment];
          return (
            <li key={r.title} style={{ borderBottom: `1px solid ${COLORS.hairline}` }}>
              <button
                type="button"
                onClick={() => onNavigate(r.tab)}
                disabled={r.locked}
                className="ws-row w-full text-left grid sm:grid-cols-12 gap-x-6 gap-y-1 py-5 px-1 disabled:cursor-default"
              >
                <span className="sm:col-span-4 text-xs pt-1" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{r.title}</span>
                <span className="sm:col-span-8">
                  <span className="block text-lg" style={{ fontFamily: FONT_FAMILY.display, color: tone.fg }}>{r.headline}</span>
                  <span className="block text-sm mt-1 leading-snug" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{r.detail}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export default function DashboardOverview({ tier, onNavigate, visitedSections = [] }: PanelProps) {
  const metrics = useWorkspaceMetrics();
  const reads = useDecisionReads(tier);

  return (
    <div>
      <PropertyHeader assessment={metrics.assessment} onNavigate={onNavigate} />
      <Rule />
      <div id={ASSESSMENT_ANCHOR} className="scroll-mt-24">
        <InvestmentAssessmentPanel assessment={metrics.assessment} changes={metrics.verdictChanges} />
      </div>
      <div className="no-print">
        <Rule />
        <AnalysisPath metrics={metrics} visitedSections={visitedSections} onNavigate={onNavigate} />
      </div>
      <Rule />

      <section aria-labelledby="spectrum-title">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
          <div>
            <Eyebrow>Valuation spectrum</Eyebrow>
            <h2 id="spectrum-title" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 500, fontSize: "1.75rem", lineHeight: 1.15, color: COLORS.ink }}>
              Where the asking price sits against the evidence.
            </h2>
          </div>
          <TextAction onClick={() => onNavigate("valuation")} className="no-print">Open valuation</TextAction>
        </div>
        <ValuationSpectrum evidence={metrics.evidence} />
        <div className="mt-4">
          <SourceNote>{metrics.evidence.sourceLabel}</SourceNote>
        </div>
      </section>

      <Rule />
      <FinancialOverview metrics={metrics} onNavigate={onNavigate} />
      <Rule />
      <DecisionReads reads={reads} onNavigate={onNavigate} />
    </div>
  );
}
