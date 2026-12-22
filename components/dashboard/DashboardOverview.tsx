"use client";

/**
 * components/dashboard/DashboardOverview.tsx
 *
 * The workspace landing page: the property and its assessment on one sheet,
 * what the score is made of, the valuation spectrum, the four headline
 * financials, and a ruled list of the deeper decisions with their current
 * read. It summarises; every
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
import { useAssumptions } from "./AssumptionsContext";
import FinancialOverview from "./FinancialOverview";
import InvestmentAssessmentPanel from "./InvestmentAssessmentPanel";
import PropertyHeader from "./PropertyHeader";
import { COLORS, FONT_FAMILY, SENTIMENT_STYLE, type VerdictSentiment } from "./theme";
import { SectionTitle, SourceNote, TextAction, formatCurrency, formatSignedCurrency } from "./ui";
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
  return <hr className="my-12 lg:my-16 border-0" style={{ height: 1, backgroundColor: COLORS.hairline }} />;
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
      title: "Hold, rent or sell",
      headline: scenario.verdictLabel,
      detail: `At 95% occupancy and today's rate the property nets ${formatSignedCurrency(scenario.projectedMonthlyNet)}/mo.`,
      sentiment: SCENARIO_SENTIMENT[scenario.verdict],
      tab: "scenario",
    },
    {
      title: "Best-returning renovation",
      headline: `${bestProject.label}, ${bestProject.roiPercent}%`,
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
        title: `Rent vs. buy, ${rentVsBuy.confidenceScore}% confidence`,
        headline: rentVsBuy.recommendedAction,
        detail: rentVsBuy.reasoning,
        sentiment: rentVsBuy.recommendedAction === "Buy" ? "favorable" : "caution",
        tab: "capital_decision",
      },
      {
        title: `Sell vs. rent it out, ${sellVsRent.confidenceScore}% confidence`,
        headline: sellVsRent.recommendedAction,
        detail: sellVsRent.reasoning,
        sentiment: sellVsRent.recommendedAction === "Rent it out" ? "favorable" : "caution",
        tab: "capital_decision",
      },
    );
  } else {
    reads.push({
      title: "Rent vs. buy, and sell vs. rent",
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
    <section aria-labelledby="decisions-title" className="grid lg:grid-cols-12 gap-8 lg:gap-14">
      <div className="lg:col-span-4">
        <SectionTitle id="decisions-title" size="lg" className="">The next questions, already answered.</SectionTitle>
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
                className="ws-row -mx-2 w-[calc(100%+16px)] rounded-sm text-left grid sm:grid-cols-12 gap-x-6 gap-y-1 py-5 px-2 disabled:cursor-default"
              >
                <span className="sm:col-span-4 text-sm pt-1" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{r.title}</span>
                <span className="sm:col-span-8">
                  <span className="block text-xl leading-snug" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 700, color: tone.fg }}>{r.headline}</span>
                  <span className="block text-[15px] mt-1.5 leading-relaxed" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{r.detail}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export default function DashboardOverview({ tier, onNavigate }: PanelProps) {
  const metrics = useWorkspaceMetrics();
  const reads = useDecisionReads(tier);

  return (
    <div>
      <PropertyHeader onNavigate={onNavigate} />
      <Rule />
      <InvestmentAssessmentPanel assessment={metrics.assessment} />
      <Rule />

      <section aria-labelledby="spectrum-title">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2 mb-10">
          <SectionTitle id="spectrum-title" size="lg" className="">Where the asking price sits against the evidence.</SectionTitle>
          <TextAction onClick={() => onNavigate("valuation")} className="no-print">Open valuation</TextAction>
        </div>
        <ValuationSpectrum evidence={metrics.evidence} />
        <div className="mt-5">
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
