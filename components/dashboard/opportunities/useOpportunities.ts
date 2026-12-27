"use client";

/**
 * components/dashboard/opportunities/useOpportunities.ts
 *
 * The opportunities in the agency's records with what was decided about
 * them, for the page and for the Dashboard, and what their buttons do.
 */

import { OPPORTUNITY_RULES, agencyOpportunities, withDecisions, type DecidedOpportunity, type OpportunityTarget } from "../../../lib/agencyOpportunities";
import { decide, memberNamed, onTeam, type Assignee, type DecisionChange, type TeamMember } from "../../../lib/opportunityDecisions";
import { useAgencyAccount } from "../agency/AgencyAccountProvider";
import { useAgency } from "../agency/AgencyProvider";
import { useAgencyIdentity } from "../agency/useAgencyIdentity";
import { useAgencyProperties } from "../agency/useAgencyProperties";
import { useOwnTypicalDays } from "../agency/useListingMarket";
import type { PanelProps } from "../PremiumDashboard";
import { useWorkspace } from "../workspace/WorkspaceProvider";

export interface Opportunities {
  items: DecidedOpportunity[];
  forSaleElsewhere: string[];
  uncheckedCount: number;
  /** The properties are still on their way, and with them what can be checked. */
  isLoading: boolean;
  /** False when it could not be stored. */
  save: (item: DecidedOpportunity, change: DecisionChange) => boolean;
}

/** Everybody in the agency's workspace; nobody outside one. */
function useTeam(): (TeamMember & { isYou: boolean })[] {
  const { state } = useAgencyAccount();
  return (state?.agency ? state.team : []).map((person) => ({ id: person.id, name: person.name || person.email, isYou: person.is_you }));
}

/** The person signed in, as one of the agency's team; null outside an agency. */
export const useMyId = (): string | null => useTeam().find(({ isYou }) => isYou)?.id ?? null;

export function useOpportunities(today: string): Opportunities {
  const { isSample, clients, listings, valuations, marketRecords, decisions, updateDecisions } = useAgency();
  const { recordOf } = useAgencyProperties();
  const { isLoading } = useWorkspace();
  const typicalOf = useOwnTypicalDays(recordOf);
  const team = useTeam();
  const { items, forSaleElsewhere, uncheckedCount } = agencyOpportunities({ clients, listings, valuations, marketRecords, recordOf, typicalOf, today });
  return {
    items: withDecisions(items, decisions).map((item) => ({ ...item, assignee: onTeam(item.assignee, team) })),
    forSaleElsewhere,
    uncheckedCount,
    isLoading: !isSample && isLoading,
    save: (item, change) => updateDecisions((list) => decide(list, { id: item.id, title: item.kind === "ended" ? `${OPPORTUNITY_RULES.ended.label}: ${item.property}` : OPPORTUNITY_RULES[item.kind].label }, change, today)),
  };
}

/** Who an opportunity can be given to: the agency's team, then the agents named on its listings. */
export function useAssignees(): (Assignee & { isYou: boolean })[] {
  const { listings } = useAgency();
  const team = useTeam();
  const { branding } = useAgencyIdentity();
  const named = [branding?.contact_name ?? "", ...listings.map(({ agent }) => agent)].filter((name) => name !== "");
  return [...team, ...Array.from(new Set(named)).filter((name) => memberNamed(team, name) === null).map((name) => ({ id: null, name, isYou: false }))];
}

/** Opens what an opportunity is about. */
export function useOpenOpportunity(onNavigate: PanelProps["onNavigate"]): (target: OpportunityTarget) => void {
  const { marketChoice, setMarketChoice, setChosenListingId, setChosenValuationId, requestValuation } = useAgency();
  return (target) => {
    if (target.kind === "listing") {
      setChosenListingId(target.id);
      onNavigate("listings");
    } else if (target.kind === "market") {
      setMarketChoice({ ...marketChoice, area: target.area });
      onNavigate("market_records");
    } else {
      if (target.kind === "valuation") setChosenValuationId(target.id);
      else requestValuation({ clientId: target.clientId, propertyId: target.propertyId });
      onNavigate("valuations");
    }
  };
}
