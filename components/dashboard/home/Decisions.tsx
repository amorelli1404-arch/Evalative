"use client";

/**
 * components/dashboard/home/Decisions.tsx
 *
 * The scenarios the user saved for their homes, with what each works out to
 * on the figures saved with it, and the questions the workspace can help
 * with. A question opens an existing view on the home shown first.
 */

import { useEffect, useState } from "react";
import { DECISION_QUESTIONS, savedDecisions, type SavedDecision } from "../../../lib/dashboardHome";
import type { PropertyRecord } from "../../../lib/propertyRecords";
import { formatMetricValue } from "../../../lib/scenarioCompare";
import { formatMoment } from "../../../lib/sourceMeta";
import type { DecisionChoice } from "../../../lib/viewUrl";
import { viewOf } from "../../../lib/workspaceNav";
import { Card } from "../cards";
import type { DashboardTier, TabKey } from "../PremiumDashboard";
import { COLORS, TYPE } from "../theme";
import { browserStore } from "../usePersistedAssumptions";

const RULE = `1px solid ${COLORS.hairline}`;
const SHOWN_SCENARIOS = 3;

type OpenAt = (propertyId: string | null, view: TabKey, decision?: DecisionChoice) => void;

function ScenarioRow({ decision, onOpen }: { decision: SavedDecision; onOpen: OpenAt }) {
  const { outcome, startingFigures, holdingYears } = decision;
  return (
    <li className="py-3" style={{ borderTop: RULE }}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <button type="button" onClick={() => onOpen(decision.propertyId, "simulator")} className="ws-link min-w-0 break-words text-left" style={{ ...TYPE.body, fontWeight: 500, color: COLORS.ink }}>{decision.name}</button>
        <span style={{ ...TYPE.source, color: COLORS.inkMuted }}>{formatMoment(decision.savedAt) ?? "Date not recorded"}</span>
      </div>
      <p style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{decision.propertyTitle}</p>
      <p className="mt-1" style={{ ...TYPE.caption, color: COLORS.ink }}>
        Cash flow {formatMetricValue("currencyPerMonth", outcome.monthlyCashFlow)}. Projected outcome {formatMetricValue("currency", outcome.projectedOutcome)} after {formatMetricValue("years", holdingYears)}, before tax.
      </p>
      {startingFigures.length > 0 && (
        <p style={{ ...TYPE.caption, color: COLORS.ochre }}>Uses the model&apos;s starting {startingFigures.join(" and ")}, which you had not changed.</p>
      )}
    </li>
  );
}

function Questions({ lead, tier, onOpen }: { lead: PropertyRecord | null; tier: DashboardTier; onOpen: OpenAt }) {
  return (
    <>
      <h4 className="mt-6 mb-2" style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>{lead ? `Questions about ${lead.title}` : "Questions to look at"}</h4>
      <ul>
        {DECISION_QUESTIONS.map(({ view, decision, question, detail }) => (
          <li key={question} className="py-3" style={{ borderTop: RULE }}>
            <span className="flex flex-wrap items-baseline justify-between gap-x-4">
              <button type="button" onClick={() => onOpen(lead?.id ?? null, view, decision)} className="ws-link text-left" style={{ ...TYPE.body, fontWeight: 500, color: COLORS.ink }}>{question}</button>
              {viewOf(view)?.maxOnly && <span style={{ ...TYPE.caption, color: tier === "max" ? COLORS.accent : COLORS.inkMuted }}>{tier === "max" ? "Max" : "Needs the Max plan"}</span>}
            </span>
            <span className="block" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{detail}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

interface DecisionsProps {
  records: readonly PropertyRecord[];
  lead: PropertyRecord | null;
  tier: DashboardTier;
  onOpen: OpenAt;
}

export default function Decisions({ records, lead, tier, onOpen }: DecisionsProps) {
  const [saved, setSaved] = useState<SavedDecision[]>([]);

  useEffect(() => {
    const read = () => setSaved(savedDecisions(browserStore, records));
    read();
    // Fires when another tab saves something.
    window.addEventListener("storage", read);
    return () => window.removeEventListener("storage", read);
  }, [records]);

  return (
    <Card titleId="decisions-title" title="Financial decisions">
      {saved.length === 0 ? (
        <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>No scenario is saved for your properties yet. Save one under Scenarios and its result is listed here.</p>
      ) : (
        <>
          <ul>{saved.slice(0, SHOWN_SCENARIOS).map((decision) => <ScenarioRow key={decision.key} decision={decision} onOpen={onOpen} />)}</ul>
          <p className="mt-2" style={{ ...TYPE.source, color: COLORS.inkMuted }}>
            {saved.length > SHOWN_SCENARIOS ? `The latest ${SHOWN_SCENARIOS} of ${saved.length}. ` : ""}Worked out from the figures saved with each scenario. Not a forecast.
          </p>
        </>
      )}
      <Questions lead={lead} tier={tier} onOpen={onOpen} />
    </Card>
  );
}
