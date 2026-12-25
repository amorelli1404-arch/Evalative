"use client";

/**
 * components/dashboard/DashboardOverview.tsx
 *
 * The property analysis, in the order a buyer asks: which property, whether
 * to buy it and why, what it is worth, what it earns, then where to look next. It summarises; every number links to the view that explains it.
 */

import {
  PROJECT_TYPES,
  calculateProjectROI,
  calculateRentVsBuy,
  calculateScenarioOutcome,
  calculateSellVsRent,
  type VerdictOutcome,
} from "../../lib/premiumTypes";
import type { DecisionId } from "../../lib/decisions";
import { NEXT_ACTION_LABEL } from "../../lib/verdictSensitivity";
import { useRef, useState } from "react";
import { prefersReducedMotion, scrollBehaviorFor } from "../../lib/motion";
import { rentToCheckAgainst } from "../../lib/rentEstimate";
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
import { openFoldsAt } from "./Fold";
import InvestmentAssessmentPanel, { SCORE_ANCHOR } from "./InvestmentAssessmentPanel";
import PropertyHeader, { ASSESSMENT_ANCHOR, formatDate } from "./PropertyHeader";
import { COLORS, SENTIMENT_STYLE, type VerdictSentiment, TYPE } from "./theme";
import { Eyebrow, PrimaryButton, SectionHeader, SourceNote, TextAction, formatCurrency, formatPercent, formatSignedCurrency } from "./ui";
import { Card, StatGrid, StatTile } from "./cards";
import ProvenanceTag from "./ProvenanceTag";
import { MISSING_ANCHOR, MissingLink } from "./verdict/MissingList";
import { usePreviousValuation } from "./usePreviousValuation";
import type { ValuationEvidence } from "./useValuationEvidence";
import { useWorkspaceMetrics, type WorkspaceMetrics } from "./useWorkspaceMetrics";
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
  /** The detail looks years ahead, so it is marked beside its figure. */
  isProjection?: boolean;
  tab: TabKey;
  decision?: DecisionId;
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
      title: "Renovation that pays back the most",
      headline: `${bestProject.label} · ${bestProject.roiPercent}%`,
      detail: `Gets back about ${formatCurrency(bestProject.valueAdded)} of a ${formatCurrency(bestProject.costEstimate)} national-average cost.`,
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
        title: "If you would live in it · rent or buy",
        isProjection: true,
        headline: rentVsBuy.recommendedAction,
        detail: rentVsBuy.reasoning,
        sentiment: rentVsBuy.recommendedAction === "Buy" ? "favorable" : "caution",
        tab: "capital_decision",
        decision: "rent_vs_buy",
      },
      {
        title: "If you already own it · sell or rent it out",
        isProjection: true,
        headline: sellVsRent.recommendedAction,
        detail: sellVsRent.reasoning,
        sentiment: sellVsRent.recommendedAction === "Rent it out" ? "favorable" : "caution",
        tab: "capital_decision",
        decision: "sell_vs_rent",
      },
    ];
  }
  return [
    holdRentOrSell,
    bestRenovation,
    {
      title: "Rent vs. buy · Sell vs. rent",
      headline: "Available on Max",
      detail: "Which choice leaves you better off, and by how much, using these same numbers.",
      sentiment: "neutral",
      tab: "capital_decision",
    },
  ];
}

function DecisionReads({ reads, onNavigate }: { reads: DecisionRead[] } & Pick<PanelProps, "onNavigate">) {
  return (
    <section aria-labelledby="decisions-title">
      <SectionHeader
        id="decisions-title"
        title="Other questions these numbers answer"
        description="The verdict is about buying this home to rent it out. These answers are about living in it, or already owning it, so they can be different."
        className="mb-4"
      />
      <ul className="grid gap-4 md:grid-cols-3">
        {reads.map((read) => (
          <li key={read.title} className="min-w-0">
            <button type="button" onClick={() => onNavigate(read.tab, read.decision)} className="ws-panel ws-lift flex h-full w-full flex-col p-4 text-left md:p-5">
              <span style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{read.title}</span>
              <span className="mt-1.5" style={{ ...TYPE.subTitle, color: SENTIMENT_STYLE[read.sentiment].fg }}>{read.headline}</span>
              <span className="mt-1.5" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
                {read.isProjection && <ProvenanceTag kind="estimate" label="Projection" className="mr-2" />}
                {read.detail}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function valuationSource(evidence: ValuationEvidence): { name: string; detail: string } {
  if (evidence.usingRealAvm) return { name: "Computer estimate", detail: "RentCast, for this address" };
  if (evidence.estimatedValue === null) return { name: "None yet", detail: "No valuation or similar listings so far" };
  return { name: "Similar homes", detail: evidence.isSampleData ? "Sample listings, not a real valuation" : "Real listings near this address" };
}

/** Where the estimate came from, how sure and how old it is. What was not reported is left to the missing list and the data checks. */
function ValuationNotes({ evidence }: { evidence: ValuationEvidence }) {
  const comparison = usePreviousValuation(evidence);
  const source = valuationSource(evidence);
  const hasDetails = evidence.confidencePercent !== null || evidence.asOf !== null || comparison !== null;
  return (
    <>
      {hasDetails && (
        <StatGrid label="About the estimate" className="mt-5">
          <StatTile label="Source" detail={source.detail}><span style={TYPE.subTitle}>{source.name}</span></StatTile>
          {evidence.confidencePercent !== null && (
            <StatTile label="How sure the estimate is" detail="Reported by the valuation model"><span style={TYPE.subTitle}>{evidence.confidencePercent}%</span></StatTile>
          )}
          {evidence.asOf !== null && (
            <StatTile label="Last updated" detail="The date of this estimate"><span style={TYPE.subTitle}>{formatDate(evidence.asOf)}</span></StatTile>
          )}
          {comparison && (
            <StatTile label="Since the last valuation" detail={comparison.previousAsOf ? `Since ${formatDate(comparison.previousAsOf)}` : undefined}>
              <span style={TYPE.subTitle}>{`${formatSignedCurrency(comparison.changeAmount)} (${comparison.changePercent >= 0 ? "+" : "−"}${Math.abs(comparison.changePercent).toFixed(1)}%)`}</span>
            </StatTile>
          )}
        </StatGrid>
      )}
      <div className="mt-3">
        <SourceNote>{evidence.sourceLabel} An estimate, not an appraisal; shown to the nearest sensible round figure.</SourceNote>
      </div>
    </>
  );
}

/** What only a connected address can show: how its value moved, the nearest listings and its local market. */
function AroundTheProperty({ evidence, onNavigate }: { evidence: ValuationEvidence; onNavigate: (tab: TabKey) => void }) {
  const { propertyId } = useAssumptions().connectedProperty;
  if (propertyId === null) return null;
  const isSynced = evidence.status === "synced";
  return (
    <>
      <ValuationHistoryChart propertyId={propertyId} evidence={evidence} />
      {isSynced && <ClosestComparables onNavigate={onNavigate} />}
      {isSynced && <div className="ws-panel p-4 md:p-5"><LocalMarket onNavigate={onNavigate} isSynced /></div>}
    </>
  );
}

/** The one suggested step. */
function NextStep({ action, onNavigate }: { action: WorkspaceMetrics["nextAction"]; onNavigate: (tab: TabKey) => void }) {
  return (
    <section aria-labelledby="next-step-title" className="ws-panel flex flex-wrap items-center justify-between gap-x-8 gap-y-4 p-4 md:p-5">
      <div className="min-w-0 flex-1 basis-72">
        <Eyebrow>Next step</Eyebrow>
        <h2 id="next-step-title" className="max-w-3xl" style={{ ...TYPE.subTitle, lineHeight: 1.45, color: COLORS.ink }}>{action.text}</h2>
      </div>
      <div className="no-print"><PrimaryButton onClick={() => onNavigate(action.tab)}>{NEXT_ACTION_LABEL[action.kind]}</PrimaryButton></div>
    </section>
  );
}

export default function DashboardOverview({ tier, onNavigate, visitedViews = [] }: PanelProps) {
  const { assumptions, connectedProperty } = useAssumptions();
  const rentSource = useInvestmentMetricsSource(useDebouncedValue(assumptions.downPaymentPercent));
  // Only a live estimate is worth comparing with; the demo one is derived from the same sample.
  const realRent = rentToCheckAgainst(rentSource.source === "live" ? rentSource.data : undefined, connectedProperty.rentEstimate)?.value ?? null;
  const metrics = useWorkspaceMetrics({ rentEstimate: realRent });
  const reads = useDecisionReads(tier);

  const [tab, setTab] = useState<AnalysisTabKey>("verdict");
  const headerRef = useRef<HTMLDivElement>(null);

  // Open the verdict part, unfold what was asked for, then bring it into view with the keyboard focus on it.
  const showInVerdict = (anchor: string) => {
    setTab("verdict");
    window.requestAnimationFrame(() => {
      const part = document.getElementById(anchor);
      if (!part) return;
      openFoldsAt(part);
      (part.querySelector("summary") ?? part).focus({ preventScroll: true });
      part.scrollIntoView({ behavior: scrollBehaviorFor(prefersReducedMotion()), block: "start" });
    });
  };
  const showAssessment = () => showInVerdict(SCORE_ANCHOR);
  const showMissing = () => showInVerdict(MISSING_ANCHOR);

  const tabs: AnalysisTab[] = [
    {
      key: "verdict",
      label: "Verdict & risk",
      content: (
        <div id={ASSESSMENT_ANCHOR} className="ws-anchor">
          <InvestmentAssessmentPanel metrics={metrics} realRent={realRent} onNavigate={onNavigate} />
        </div>
      ),
    },
    {
      key: "valuation",
      label: "Value",
      content: (
        <div className="grid gap-6">
          <Card
            title="How the asking price compares"
            titleId="spectrum-title"
            headingLevel={2}
            action={<TextAction onClick={() => onNavigate("valuation")} className="no-print">Open the full valuation</TextAction>}
          >
            <ValuationSpectrum evidence={metrics.evidence} />
            <ValuationNotes evidence={metrics.evidence} />
          </Card>
          <MissingLink metrics={metrics} onShow={showMissing} />
          <AroundTheProperty evidence={metrics.evidence} onNavigate={onNavigate} />
        </div>
      ),
    },
    { key: "money", label: "Money", content: <FinancialOverview metrics={metrics} realRent={realRent} onNavigate={onNavigate} onShowMissing={showMissing} /> },
    {
      key: "next",
      label: "Next steps",
      content: (
        <div className="grid gap-8">
          <NextStep action={metrics.nextAction} onNavigate={onNavigate} />
          <OpportunityList metrics={metrics} onNavigate={onNavigate} />
          <AnalysisPath metrics={metrics} visitedViews={visitedViews} onNavigate={onNavigate} />
          <DecisionReads reads={reads} onNavigate={onNavigate} />
        </div>
      ),
    },
  ];

  return (
    <div className="ws-analysis">
      <div ref={headerRef}>
        <PropertyHeader assessment={metrics.assessment} rankedReasons={metrics.rankedReasons} onNavigate={onNavigate} onShowAssessment={showAssessment} />
      </div>
      <div className="mt-3">
        <AnalysisTabs tabs={tabs} active={tab} onSelect={setTab} metrics={metrics} watchRef={headerRef} />
      </div>
    </div>
  );
}
