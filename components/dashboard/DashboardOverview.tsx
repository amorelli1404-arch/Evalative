"use client";

/**
 * components/dashboard/DashboardOverview.tsx
 *
 * The workspace landing page, in the order a buyer asks: which property,
 * what it is worth, what it earns, whether to buy it and why, then where to
 * look next. It summarises; every number links to the view that explains it.
 */

import {
  PROJECT_TYPES,
  calculateProjectROI,
  calculateRentVsBuy,
  calculateScenarioOutcome,
  calculateSellVsRent,
  type VerdictOutcome,
} from "../../lib/premiumTypes";
import { NEXT_ACTION_LABEL } from "../../lib/verdictSensitivity";
import { useRef, useState } from "react";
import { prefersReducedMotion, scrollBehaviorFor } from "../../lib/motion";
import AnalysisPath from "./AnalysisPath";
import AnalysisTabs, { type AnalysisTab, type AnalysisTabKey } from "./AnalysisTabs";
import { useAssumptions } from "./AssumptionsContext";
import ClosestComparables from "./ClosestComparables";
import LocalMarket from "./home/LocalMarket";
import OpportunityList from "./OpportunityList";
import ValuationHistoryChart from "./ValuationHistoryChart";
import { useDebouncedValue } from "./useDebouncedValue";
import { useInvestmentMetricsSource } from "./usePropertyData";
import FinancialOverview from "./FinancialOverview";
import InvestmentAssessmentPanel from "./InvestmentAssessmentPanel";
import PropertyHeader, { ASSESSMENT_ANCHOR, formatDate } from "./PropertyHeader";
import { COLORS, FONT_FAMILY, SENTIMENT_STYLE, type VerdictSentiment, TYPE } from "./theme";
import { Eyebrow, PrimaryButton, SourceNote, TextAction, formatCurrency, formatPercent, formatSignedCurrency } from "./ui";
import { usePreviousValuation } from "./usePreviousValuation";
import type { ValuationEvidence } from "./useValuationEvidence";
import { useWorkspaceMetrics, type WorkspaceMetrics } from "./useWorkspaceMetrics";
import ValuationSpectrum from "./ValuationSpectrum";
import VerdictFigures from "./VerdictFigures";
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
}

function Rule() {
  return <hr className="my-14 lg:my-20 border-0" style={{ height: 1, backgroundColor: COLORS.hairline }} />;
}

function useDecisionReads(tier: PanelProps["tier"]): DecisionRead[] {
  const { assumptions, financingInputs, capitalInputs } = useAssumptions();
  const occupancyRatePercent = 100 - assumptions.vacancyPercent;
  const scenario = calculateScenarioOutcome(
    { interestRateDeltaPercent: 0, holdingPeriodYears: assumptions.holdingYears, marketAdjustmentPercent: 0, occupancyRatePercent },
    financingInputs,
  );
  const bestProject = PROJECT_TYPES.map((type) => calculateProjectROI(type)).sort((a, b) => b.roiPercent - a.roiPercent)[0];

  const holdRentOrSell: DecisionRead = {
      title: "If you already own it · hold, rent or sell",
      headline: scenario.verdictLabel,
      detail: `At ${formatPercent(occupancyRatePercent, 0)} occupancy and this mortgage rate the property nets ${formatSignedCurrency(scenario.projectedMonthlyNet)}/mo.`,
      sentiment: SCENARIO_SENTIMENT[scenario.verdict],
      tab: "scenario",
  };
  const bestRenovation: DecisionRead = {
      title: "Best-returning renovation",
      headline: `${bestProject.label} · ${bestProject.roiPercent}%`,
      detail: `Recoups about ${formatCurrency(bestProject.valueAdded)} of a ${formatCurrency(bestProject.costEstimate)} national-average cost.`,
      sentiment: bestProject.roiPercent >= 100 ? "favorable" : "caution",
      tab: tier === "max" ? "dynamic_renovation" : "renovation",
  };

  if (tier === "max") {
    const rentVsBuy = calculateRentVsBuy(capitalInputs);
    const sellVsRent = calculateSellVsRent(capitalInputs);
    // Max answers the owner's question with the fuller sell-or-let comparison, so it is asked once.
    return [
      bestRenovation,
      {
        title: `If you would live in it · rent or buy · ${formatCurrency(rentVsBuy.netAdvantage)} apart`,
        headline: rentVsBuy.recommendedAction,
        detail: rentVsBuy.reasoning,
        sentiment: rentVsBuy.recommendedAction === "Buy" ? "favorable" : "caution",
        tab: "capital_decision",
      },
      {
        title: `If you already own it · sell or rent it out · ${formatCurrency(sellVsRent.netAdvantage)} apart`,
        headline: sellVsRent.recommendedAction,
        detail: sellVsRent.reasoning,
        sentiment: sellVsRent.recommendedAction === "Rent it out" ? "favorable" : "caution",
        tab: "capital_decision",
      },
    ];
  }
  return [
    holdRentOrSell,
    bestRenovation,
    {
      title: "Rent vs. buy · Sell vs. rent",
      headline: "Available on Max",
      detail: "Which way your two biggest capital decisions point, and by how much, from these same numbers.",
      sentiment: "neutral",
      tab: "capital_decision",
    },
  ];
}

function DecisionReads({ reads, onNavigate }: { reads: DecisionRead[]; onNavigate: (tab: TabKey) => void }) {
  return (
    <section aria-labelledby="decisions-title" className="grid lg:grid-cols-12 gap-10 lg:gap-14">
      <div className="lg:col-span-4">
        <Eyebrow>Further decisions</Eyebrow>
        <h2 id="decisions-title" style={{ ...TYPE.sectionTitle, color: COLORS.ink }}>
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
                className="ws-row w-full text-left grid sm:grid-cols-12 gap-x-6 gap-y-1 py-5 px-1"
              >
                <span className="sm:col-span-4 text-[13px] pt-1" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{r.title}</span>
                <span className="sm:col-span-8">
                  <span className="block text-lg" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 600, letterSpacing: "-0.02em", color: tone.fg }}>{r.headline}</span>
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

/** Source and date of the estimate, its confidence, and how it compares with the last one. */
function ValuationNotes({ evidence }: { evidence: ValuationEvidence }) {
  const comparison = usePreviousValuation(evidence);
  const facts = [
    { label: "Confidence", value: evidence.confidencePercent !== null ? `${evidence.confidencePercent}%` : "Not reported" },
    { label: "Last updated", value: evidence.asOf ? formatDate(evidence.asOf) : evidence.isSampleData ? "Sample figures" : "No date reported" },
    {
      label: "Since the last valuation",
      value: comparison
        ? `${formatSignedCurrency(comparison.changeAmount)} (${comparison.changePercent >= 0 ? "+" : "−"}${Math.abs(comparison.changePercent).toFixed(1)}%)${comparison.previousAsOf ? ` since ${formatDate(comparison.previousAsOf)}` : ""}`
        : "No earlier one to compare",
    },
  ];
  return (
    <>
      <dl className="mt-8 grid sm:grid-cols-3 gap-x-8 gap-y-4">
        {facts.map((fact) => (
          <div key={fact.label}>
            <dt className="text-[13px]" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{fact.label}</dt>
            <dd className="text-sm mt-0.5" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>{fact.value}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-4">
        <SourceNote>{evidence.sourceLabel} An estimate, not an appraisal; shown to the nearest sensible round figure.</SourceNote>
      </div>
    </>
  );
}

/** What only a connected address can show: how its value moved, the nearest listings and its local market. */
function AroundTheProperty({ evidence, onNavigate }: { evidence: ValuationEvidence; onNavigate: (tab: TabKey) => void }) {
  const { propertyId } = useAssumptions().connectedProperty;
  if (propertyId === null) {
    return (
      <p className="mt-10 max-w-2xl" style={{ ...TYPE.body, color: COLORS.inkMuted }}>
        Value history, nearby listings and local market figures need a connected address.{" "}
        <TextAction onClick={() => onNavigate("properties")} className="no-print">Connect an address</TextAction>
      </p>
    );
  }
  const isSynced = evidence.status === "synced";
  return (
    <div className="mt-14 flex flex-col gap-14">
      <ValuationHistoryChart propertyId={propertyId} evidence={evidence} />
      {isSynced && <ClosestComparables onNavigate={onNavigate} />}
      {isSynced && <LocalMarket onNavigate={onNavigate} isSynced />}
    </div>
  );
}

/** The one suggested step. Left out of the print, where the verdict part already gives it. */
function NextStep({ action, onNavigate }: { action: WorkspaceMetrics["nextAction"]; onNavigate: (tab: TabKey) => void }) {
  return (
    <section aria-labelledby="next-step-title" className="no-print">
      <Eyebrow>Next step</Eyebrow>
      <h2 id="next-step-title" className="max-w-2xl" style={{ ...TYPE.sectionTitle, color: COLORS.ink }}>{action.text}</h2>
      <div className="mt-5">
        <PrimaryButton onClick={() => onNavigate(action.tab)}>{NEXT_ACTION_LABEL[action.kind]}</PrimaryButton>
      </div>
    </section>
  );
}

export default function DashboardOverview({ tier, onNavigate, visitedViews = [] }: PanelProps) {
  const { assumptions } = useAssumptions();
  const rentSource = useInvestmentMetricsSource(useDebouncedValue(assumptions.downPaymentPercent));
  // Only a live estimate is worth comparing with; the demo one is derived from the same sample.
  const realRent = rentSource.source === "live" ? rentSource.data?.monthly_rent_used ?? null : null;
  const metrics = useWorkspaceMetrics({ rentEstimate: realRent });
  const reads = useDecisionReads(tier);

  const [tab, setTab] = useState<AnalysisTabKey>("verdict");
  const headerRef = useRef<HTMLDivElement>(null);

  // "See what drives the verdict": open the verdict part, then bring the assessment into view.
  const showAssessment = () => {
    setTab("verdict");
    window.requestAnimationFrame(() =>
      document.getElementById(ASSESSMENT_ANCHOR)?.scrollIntoView({ behavior: scrollBehaviorFor(prefersReducedMotion()), block: "start" }),
    );
  };

  const tabs: AnalysisTab[] = [
    {
      key: "verdict",
      label: "Verdict & risk",
      content: (
        <>
          <VerdictFigures metrics={metrics} realRent={realRent} onNavigate={onNavigate} />
          <Rule />
          <div id={ASSESSMENT_ANCHOR} className="ws-anchor">
            <InvestmentAssessmentPanel metrics={metrics} onNavigate={onNavigate} />
          </div>
        </>
      ),
    },
    {
      key: "valuation",
      label: "Valuation",
      content: (
        <section aria-labelledby="spectrum-title">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
            <div>
              <Eyebrow>Valuation</Eyebrow>
              <h2 id="spectrum-title" style={{ ...TYPE.sectionTitle, color: COLORS.ink }}>
                Where the asking price sits against the evidence.
              </h2>
            </div>
            <TextAction onClick={() => onNavigate("valuation")} className="no-print">Open the full valuation</TextAction>
          </div>
          <ValuationSpectrum evidence={metrics.evidence} />
          <ValuationNotes evidence={metrics.evidence} />
          <AroundTheProperty evidence={metrics.evidence} onNavigate={onNavigate} />
        </section>
      ),
    },
    { key: "money", label: "Money", content: <FinancialOverview metrics={metrics} realRent={realRent} onNavigate={onNavigate} /> },
    {
      key: "next",
      label: "Next steps",
      content: (
        <>
          <NextStep action={metrics.nextAction} onNavigate={onNavigate} />
          <OpportunityList metrics={metrics} onNavigate={onNavigate} />
          <Rule />
          <div className="no-print">
            <AnalysisPath metrics={metrics} visitedViews={visitedViews} onNavigate={onNavigate} />
            <Rule />
          </div>
          <DecisionReads reads={reads} onNavigate={onNavigate} />
        </>
      ),
    },
  ];

  return (
    <div>
      <div ref={headerRef}>
        <PropertyHeader assessment={metrics.assessment} onNavigate={onNavigate} onShowAssessment={showAssessment} />
      </div>
      <div className="mt-10">
        <AnalysisTabs tabs={tabs} active={tab} onSelect={setTab} metrics={metrics} watchRef={headerRef} />
      </div>
    </div>
  );
}
