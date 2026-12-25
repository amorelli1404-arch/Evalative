"use client";

/**
 * components/dashboard/InvestmentAssessmentPanel.tsx
 *
 * The verdict part of the analysis. The verdict, its score and the biggest
 * reason for it stand in the property header above; this part follows with
 * the figures it rests on, what would change it and what is missing. How the
 * score is made up, the risk checks and the reliability of the data fold
 * away below. All of it comes from calculateInvestmentAssessment
 * (lib/workspaceAnalytics.ts), which is unit-tested and fed only by the
 * shared assumptions and valuation evidence.
 */

import { CONFIDENCE_LEVEL_LABEL } from "../../lib/dataConfidence";
import { listRiskPoints, listStrengthPoints, type VerdictPoint } from "../../lib/verdictRisks";
import { MAIN_RISK_LIMIT, selectMainRisks } from "../../lib/workspaceAnalytics";
import { TONE, type Tone } from "./cards";
import Fold from "./Fold";
import type { TabKey } from "./PremiumDashboard";
import { SPACE, TYPE, alpha } from "./theme";
import type { WorkspaceMetrics } from "./useWorkspaceMetrics";
import DataConfidenceCard, { LEVEL_TONE } from "./verdict/DataConfidenceCard";
import { OWN_RELIABILITY_DETAIL, RELIABILITY_COPY } from "./verdict/copy";
import MissingList from "./verdict/MissingList";
import ScoreBreakdown from "./verdict/ScoreBreakdown";
import { useVerdictReadings } from "./verdict/useVerdictReadings";
import VerdictChanges from "./verdict/VerdictChanges";
import { RisksCard, StrengthsCard } from "./verdict/VerdictPoints";
import VerdictFigures from "./VerdictFigures";
import { useOpenProperty } from "./workspace/useOpenProperty";

export { LEVER_COPY, RATING_COPY, RELIABILITY_COPY } from "./verdict/copy";

/** Where "What drives the verdict" leads: the parts of the score. */
export const SCORE_ANCHOR = "score-parts";

interface InvestmentAssessmentPanelProps {
  metrics: WorkspaceMetrics;
  realRent: number | null;
  onNavigate: (tab: TabKey) => void;
}

function LevelBadge({ tone, children }: { tone: Tone; children: string }) {
  const { fg } = TONE[tone];
  return <span className="px-2 py-0.5" style={{ ...TYPE.fieldLabel, color: fg, borderRadius: 6, backgroundColor: alpha(fg, 0.12) }}>{children}</span>;
}

/** The names of the risks, so the row says what is in it before it is opened. */
function riskSummary(points: readonly VerdictPoint[]): string {
  if (points.length === 0) return "No material risks flagged at these numbers";
  return points.map((point) => point.title).join(" · ");
}

export default function InvestmentAssessmentPanel({ metrics, realRent, onNavigate }: InvestmentAssessmentPanelProps) {
  const { assessment, verdictChanges, verdictAssumptions } = metrics;
  const readings = useVerdictReadings(metrics, realRent);
  const isOwnFigures = useOpenProperty().ownRecord !== null;
  // Ranked by the engine; asking for as many as there are keeps the ones past the first few too.
  const ranked = selectMainRisks(assessment, Math.max(MAIN_RISK_LIMIT, assessment.findings.length));
  const risks = listRiskPoints(ranked, readings.hasPrice ? readings.risk.factors : [], { reliability: assessment.reliability, isCapped: assessment.isCapped, isOwnFigures });
  const { level } = readings.confidence;

  return (
    <div className="grid gap-4">
      <VerdictFigures metrics={metrics} readings={readings} />
      <VerdictChanges assessment={assessment} changes={verdictChanges} isOwnFigures={isOwnFigures} />
      <MissingList metrics={metrics} onNavigate={onNavigate} />
      <div className={SPACE.folds}>
        <Fold id={SCORE_ANCHOR} title="What the score is made of" detail="The three parts, the score bands and how they are worked out">
          <ScoreBreakdown metrics={metrics} />
        </Fold>
        <Fold title="Risks and positives" detail={riskSummary(risks)}>
          <RisksCard points={risks} grade={readings.hasPrice ? readings.risk.grade : null} onNavigate={onNavigate} />
          <StrengthsCard points={listStrengthPoints(assessment.findings)} onNavigate={onNavigate} />
        </Fold>
        <Fold
          title="How far these figures can be trusted"
          detail="Where the value comes from, and the figures behind the verdict"
          badge={<LevelBadge tone={LEVEL_TONE[level]}>{CONFIDENCE_LEVEL_LABEL[level]}</LevelBadge>}
        >
          <DataConfidenceCard
            confidence={readings.confidence}
            reliabilityDetail={isOwnFigures ? OWN_RELIABILITY_DETAIL : RELIABILITY_COPY[assessment.reliability].detail}
            assumptions={verdictAssumptions}
            onNavigate={onNavigate}
          />
        </Fold>
      </div>
    </div>
  );
}
