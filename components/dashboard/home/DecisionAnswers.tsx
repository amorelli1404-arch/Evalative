"use client";

/**
 * components/dashboard/home/DecisionAnswers.tsx
 *
 * The four decision cards with their answers, for the home that is open. The
 * answers are the decisions view's own (decisions/useDecisions.ts). One that
 * still rests on a value or a rent nobody entered is not shown as this
 * home's: the card says what is missing instead.
 */

import type { GuideOption } from "../../../lib/decisionGuide";
import type { DecisionId } from "../../../lib/decisions";
import { useConnectedProperty } from "../AssumptionsContext";
import DecisionResult from "../decisions/DecisionResult";
import DecisionRows from "../decisions/DecisionRows";
import { useStartingNotice } from "../decisions/StartingFigures";
import useDecisions, { type Decision } from "../decisions/useDecisions";
import type { DashboardTier } from "../PremiumDashboard";
import { COLORS, TYPE } from "../theme";

function HomeAnswer({ id, decision }: { id: DecisionId; decision: Decision }) {
  const notice = useStartingNotice(id);
  if (notice === null) return <DecisionResult report={decision.report} keyFigures={decision.keyFigures} condition={id === "rent_vs_buy" ? decision.insight?.condition : null} />;
  return (
    <>
      <span className="mt-1 block" style={{ ...TYPE.subTitle, color: COLORS.ochre }}>Needs your figures</span>
      <span className="ws-decision-rest mt-0.5 block" style={{ ...TYPE.body, lineHeight: 1.4, color: COLORS.inkMuted }}>The answer still rests on starting figures, not yours. Open it to enter your own.</span>
    </>
  );
}

export default function DecisionAnswers({ tier, onChoose }: { tier: DashboardTier; onChoose: (option: GuideOption) => void }) {
  const { byId } = useDecisions();
  const { propertyId, property, marketData, marketDataError } = useConnectedProperty();
  // Until its own figures are in, an account home still holds the model's.
  const isWaiting = propertyId !== null && (property === undefined || property.data_sync_status === "pending" || (property.data_sync_status === "synced" && !marketData && marketDataError === null));
  return <DecisionRows tier={tier} onChoose={onChoose} resultOf={({ choice }) => (isWaiting || choice === "all" ? null : <HomeAnswer id={choice} decision={byId[choice]} />)} />;
}
