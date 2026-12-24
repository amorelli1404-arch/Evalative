"use client";

/**
 * components/dashboard/OpportunityList.tsx
 *
 * What could improve the open property, at the end of the analysis: the
 * price, rent or rate that would lift the verdict, the rent that covers the
 * costs, and the user's own renovation plan when it gains. Rules and figures:
 * lib/propertyOpportunities.ts. Hidden when there is nothing to list, and for
 * the sample property.
 */

import { useEffect, useMemo, useState } from "react";
import { isFigureEntered } from "../../lib/enteredFigures";
import { toFinancingInputs } from "../../lib/premiumTypes";
import { buildOpportunities, ownPlanSummary } from "../../lib/propertyOpportunities";
import { readPlan, readPlanSettings, type PlanProject } from "../../lib/renovationPlan";
import { useAssumptions } from "./AssumptionsContext";
import type { TabKey } from "./PremiumDashboard";
import { COLORS, TYPE } from "./theme";
import { SectionHeader, TextAction } from "./ui";
import { factStore } from "./usePropertyFacts";
import type { WorkspaceMetrics } from "./useWorkspaceMetrics";
import { useOpenProperty } from "./workspace/useOpenProperty";

interface StoredPlan {
  projects: PlanProject[];
  monthsOfWork: number;
}

/** The renovation plan kept for this home. Read after mount, so the server and the first browser render agree. */
function useStoredPlan(propertyId: string | null): StoredPlan | null {
  const [stored, setStored] = useState<(StoredPlan & { propertyId: string }) | null>(null);
  useEffect(() => {
    setStored(propertyId === null ? null : { propertyId, projects: readPlan(factStore, propertyId), monthsOfWork: readPlanSettings(factStore, propertyId).monthsOfWork });
  }, [propertyId]);
  // Never the plan of the home that was open a moment ago.
  return stored !== null && stored.propertyId === propertyId ? stored : null;
}

export default function OpportunityList({ metrics, onNavigate }: { metrics: WorkspaceMetrics; onNavigate: (tab: TabKey) => void }) {
  const { assumptions, financing } = useAssumptions();
  const open = useOpenProperty();
  const stored = useStoredPlan(open.id);
  const { evidence, verdictChanges, baseCase } = metrics;
  const isOwnFigures = open.ownRecord !== null;

  const { sellingCostPercent } = assumptions;
  // Rounded as the renovation view rounds it, so both show the same gain.
  const monthlyCarryingCost = Math.round(financing.totalMonthlyCost);
  const plan = useMemo(
    () => (stored === null ? null : ownPlanSummary(stored.projects, { sellingCostPercent, monthsOfWork: stored.monthsOfWork, monthlyCarryingCost })),
    [stored, sellingCostPercent, monthlyCarryingCost],
  );
  if (open.id === null) return null;
  const opportunities = buildOpportunities({
    isStartingPrice: evidence.isStartingPrice,
    isStartingRent: open.ownRecord !== null && !isFigureEntered("monthlyRent", assumptions.monthlyRent, open.ownRecord.confirmed),
    isOwnFigures,
    // Until the sync has landed the verdict rests on incomplete evidence.
    verdictChanges: evidence.status === "synced" ? verdictChanges : [],
    financing: toFinancingInputs(assumptions),
    monthlyCashFlow: baseCase.monthlyCashFlow,
    plan,
  });
  if (opportunities.length === 0) return null;

  return (
    <section aria-labelledby="opportunity-list-title">
      <SectionHeader
        id="opportunity-list-title"
        title="What would make this a better buy"
        description={isOwnFigures ? "Worked out from your own figures only. The sample homes are not used here." : "Each line changes one thing and keeps the rest of your figures as they are."}
        className="mb-4"
      />
      <ul className="ws-panel">
        {opportunities.map((entry, index) => (
          <li key={entry.id} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 px-4 py-4 md:px-6" style={{ borderTop: index === 0 ? undefined : `1px solid ${COLORS.hairline}` }}>
            <span className="min-w-0 flex-1 basis-64">
              <span className="block" style={{ ...TYPE.subTitle, color: COLORS.ink }}>{entry.title}</span>
              <span className="block mt-1" style={{ ...TYPE.body, color: COLORS.inkMuted }}>{entry.detail}</span>
              <span className="block mt-1" style={{ ...TYPE.source, color: COLORS.inkMuted }}>{entry.basis}</span>
            </span>
            <TextAction onClick={() => onNavigate(entry.view)} className="no-print">
              Open<span className="sr-only">: {entry.title}</span>
            </TextAction>
          </li>
        ))}
      </ul>
    </section>
  );
}
