"use client";

/**
 * components/dashboard/InvestmentAssessmentPanel.tsx
 *
 * The verdict part of the analysis, in the order it is read: the verdict
 * with its score and next step, what the score is made of, the figures it
 * rests on, what speaks for and against, how far the data can be trusted,
 * and what would change the answer. All of it comes from
 * calculateInvestmentAssessment (lib/workspaceAnalytics.ts), which is
 * unit-tested and fed only by the shared assumptions and valuation evidence.
 */

import { listRiskPoints, listStrengthPoints } from "../../lib/verdictRisks";
import { MAIN_RISK_LIMIT, selectMainRisks } from "../../lib/workspaceAnalytics";
import Fold from "./Fold";
import type { TabKey } from "./PremiumDashboard";
import { SPACE } from "./theme";
import type { WorkspaceMetrics } from "./useWorkspaceMetrics";
import DataConfidenceCard from "./verdict/DataConfidenceCard";
import { OWN_RELIABILITY_DETAIL, RELIABILITY_COPY } from "./verdict/copy";
import ScoreBreakdown from "./verdict/ScoreBreakdown";
import { useVerdictReadings } from "./verdict/useVerdictReadings";
import VerdictCard from "./verdict/VerdictCard";
import VerdictChanges from "./verdict/VerdictChanges";
import { RisksCard, StrengthsCard } from "./verdict/VerdictPoints";
import VerdictFigures from "./VerdictFigures";
import { useOpenProperty } from "./workspace/useOpenProperty";

export { LEVER_COPY, RATING_COPY, RELIABILITY_COPY } from "./verdict/copy";

interface InvestmentAssessmentPanelProps {
  metrics: WorkspaceMetrics;
  realRent: number | null;
  onNavigate: (tab: TabKey) => void;
}

export default function InvestmentAssessmentPanel({ metrics, realRent, onNavigate }: InvestmentAssessmentPanelProps) {
  const { assessment, verdictChanges, missingInformation, verdictAssumptions } = metrics;
  const readings = useVerdictReadings(metrics, realRent);
  const isOwnFigures = useOpenProperty().ownRecord !== null;
  // Ranked by the engine; asking for as many as there are keeps the ones past the first few too.
  const ranked = selectMainRisks(assessment, Math.max(MAIN_RISK_LIMIT, assessment.findings.length));
  const risks = listRiskPoints(ranked, readings.hasPrice ? readings.risk.factors : [], { reliability: assessment.reliability, isCapped: assessment.isCapped, isOwnFigures });

  return (
    <div className="grid gap-4">
      <div className="grid gap-4 lg:grid-cols-12">
        <VerdictCard metrics={metrics} onNavigate={onNavigate} className="lg:col-span-5" />
        <ScoreBreakdown metrics={metrics} className="lg:col-span-7" />
      </div>
      <VerdictFigures metrics={metrics} readings={readings} realRent={realRent} />
      <StrengthsCard points={listStrengthPoints(assessment.findings)} onNavigate={onNavigate} />
      <RisksCard points={risks} grade={readings.hasPrice ? readings.risk.grade : null} onNavigate={onNavigate} />
      <div className={SPACE.folds}>
        <Fold title="How far these figures can be trusted" detail="Where the value, rent and inputs come from, and what is missing">
          <DataConfidenceCard
            confidence={readings.confidence}
            reliabilityDetail={isOwnFigures ? OWN_RELIABILITY_DETAIL : RELIABILITY_COPY[assessment.reliability].detail}
            missing={missingInformation}
            assumptions={verdictAssumptions}
            onNavigate={onNavigate}
          />
        </Fold>
        <Fold title="What could change this answer" detail="The nearest price, rent and mortgage rate that lead to another verdict">
          <VerdictChanges assessment={assessment} changes={verdictChanges} isOwnFigures={isOwnFigures} />
        </Fold>
      </div>
    </div>
  );
}
