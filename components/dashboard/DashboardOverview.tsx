"use client";

/**
 * components/dashboard/DashboardOverview.tsx
 *
 * The property analysis, in the order an agent needs it: which property and
 * whose it is, how it rates as an investment and why, what it is worth, what
 * it earns, then the tools for the client's question. It summarises; every
 * number links to the view that explains it.
 */

import { NEXT_ACTION_LABEL } from "../../lib/verdictSensitivity";
import { useRef, useState } from "react";
import { prefersReducedMotion, scrollBehaviorFor } from "../../lib/motion";
import { rentToCheckAgainst } from "../../lib/rentEstimate";
import { useOpenAgencyPropertyId } from "./agency/useOpenAgencyPropertyId";
import AssistantShortcuts from "./agencyAssistant/AssistantShortcuts";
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
import PropertyClientLine from "./PropertyClientLine";
import PropertyHeader, { ASSESSMENT_ANCHOR, formatDate } from "./PropertyHeader";
import { COLORS, TYPE } from "./theme";
import { Eyebrow, PrimaryButton, SourceNote, TextAction, formatSignedCurrency } from "./ui";
import { Card, StatGrid, StatTile } from "./cards";
import { MISSING_ANCHOR, MissingLink } from "./verdict/MissingList";
import { usePreviousValuation } from "./usePreviousValuation";
import type { ValuationEvidence } from "./useValuationEvidence";
import { useWorkspaceMetrics, type WorkspaceMetrics } from "./useWorkspaceMetrics";
import ValuationSpectrum from "./ValuationSpectrum";
import type { PanelProps, TabKey } from "./PremiumDashboard";

function valuationSource(evidence: ValuationEvidence): { name: string; detail: string } {
  if (evidence.usingRealAvm) return { name: "Computer estimate", detail: "RentCast, for this address" };
  if (evidence.estimatedValue === null) return { name: "None yet", detail: "No valuation or comparable listings so far" };
  return { name: "Comparables", detail: evidence.isSampleData ? "Sample listings, not a real valuation" : "Asking prices of listings near this address" };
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
            <StatTile label="Confidence" detail="Reported by the valuation model"><span style={TYPE.subTitle}>{evidence.confidencePercent}%</span></StatTile>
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

export default function DashboardOverview({ onNavigate, visitedViews = [] }: PanelProps) {
  const agencyPropertyId = useOpenAgencyPropertyId();
  const { assumptions, connectedProperty } = useAssumptions();
  const rentSource = useInvestmentMetricsSource(useDebouncedValue(assumptions.downPaymentPercent));
  // Only a live estimate is worth comparing with; the demo one is derived from the same sample.
  const realRent = rentToCheckAgainst(rentSource.source === "live" ? rentSource.data : undefined, connectedProperty.rentEstimate)?.value ?? null;
  const metrics = useWorkspaceMetrics({ rentEstimate: realRent });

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
      label: "Estimated value",
      content: (
        <div className="grid gap-6">
          <Card
            title="How the list price compares with the estimate"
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
    { key: "money", label: "Investment returns", content: <FinancialOverview metrics={metrics} realRent={realRent} onNavigate={onNavigate} onShowMissing={showMissing} /> },
    {
      key: "next",
      label: "Next steps",
      content: (
        <div className="grid gap-8">
          <NextStep action={metrics.nextAction} onNavigate={onNavigate} />
          <OpportunityList metrics={metrics} onNavigate={onNavigate} />
          <AnalysisPath metrics={metrics} visitedViews={visitedViews} onNavigate={onNavigate} />
        </div>
      ),
    },
  ];

  return (
    <div className="ws-analysis">
      <div ref={headerRef}>
        <PropertyHeader assessment={metrics.assessment} rankedReasons={metrics.rankedReasons} onNavigate={onNavigate} onShowAssessment={showAssessment} />
        <PropertyClientLine onNavigate={onNavigate} />
        {agencyPropertyId !== null && <AssistantShortcuts propertyId={agencyPropertyId} onNavigate={onNavigate} />}
      </div>
      <div className="mt-3">
        <AnalysisTabs tabs={tabs} active={tab} onSelect={setTab} metrics={metrics} watchRef={headerRef} />
      </div>
    </div>
  );
}
