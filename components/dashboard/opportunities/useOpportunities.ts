"use client";

/**
 * components/dashboard/opportunities/useOpportunities.ts
 *
 * The opportunities in the agency's records with what was decided about
 * them, for the page and for the Dashboard, and what their buttons do.
 */

import { OPPORTUNITY_RULES, agencyOpportunities, withDecisions, type DecidedOpportunity, type OpportunityTarget } from "../../../lib/agencyOpportunities";
import { isLocalId } from "../../../lib/localPortfolio";
import { decide, memberNamed, onTeam, type Assignee, type DecisionChange, type OpportunityDecision, type TeamMember } from "../../../lib/opportunityDecisions";
import { settingsOf } from "../../../lib/opportunitySettings";
import { nameToPick, sharedNames } from "../../../lib/agency/teamNames";
import { useLeads } from "../../../lib/api/hooks";
import { useAgencyAccount } from "../agency/AgencyAccountProvider";
import { useAgency } from "../agency/AgencyProvider";
import { useAgencyIdentity } from "../agency/useAgencyIdentity";
import { useAgencyProperties } from "../agency/useAgencyProperties";
import { useOwnTypicalDays } from "../agency/useListingMarket";
import { useLeadAccount } from "../leads/useLeadDesk";
import { useOwnOffices } from "../market/useOwnOffices";
import type { PanelProps } from "../PremiumDashboard";
import { useWorkspace } from "../workspace/WorkspaceProvider";

export interface Opportunities {
  items: DecidedOpportunity[];
  forSaleElsewhere: string[];
  uncheckedCount: number;
  /** Past clients who were contacted too recently for a reminder. */
  restingCount: number;
  /** The properties are still on their way, and with them what can be checked. */
  isLoading: boolean;
  /** Past clients are left out while a listing's property is not read: they may be listed with the agency. */
  isPastUnchecked: boolean;
  /** False when it could not be stored. */
  save: (item: DecidedOpportunity, change: DecisionChange) => boolean;
}

/**
 * What a change to a past client's reminder takes along. Its first own decision
 * goes on from the one about their home, and a dismissal that no longer counts
 * is let go: it is counted from the last change, so it would count again.
 */
function carriedOver(item: DecidedOpportunity, list: readonly OpportunityDecision[]): DecisionChange {
  if (item.reminder === undefined) return {};
  const isFirst = !list.some(({ id }) => id === item.id);
  return { ...(isFirst && { assignee: item.assignee, isSaved: item.isSaved }), ...(isFirst || !item.isDismissed ? { dismissedKey: item.isDismissed ? item.evidenceKey : null } : {}) };
}

/** Somebody an opportunity can be given to, with what to call them in a list. */
export interface AssigneeOption extends Assignee {
  label: string;
  isYou: boolean;
  teamId: string | null;
}

/** Everybody in the agency's workspace; nobody outside one. */
function useTeam(): (TeamMember & AssigneeOption)[] {
  const { state } = useAgencyAccount();
  const team = state?.agency ? state.team : [];
  const shared = sharedNames(team);
  return team.map((person) => ({ id: person.id, name: person.name || person.email, label: `${nameToPick(person, shared)}${person.is_you ? " (you)" : ""}`, isYou: person.is_you, teamId: person.team_id ?? null }));
}

/** The person signed in, as one of the agency's team; null outside an agency. */
export const useMyId = (): string | null => useTeam().find(({ isYou }) => isYou)?.id ?? null;

/** The leads this person can answer: all of them for an owner, else their own and the ones nobody has. */
function useOpenLeads() {
  const { agencyId, isOwner } = useLeadAccount();
  const { list } = useLeads(agencyId);
  return (list?.leads ?? []).filter((lead) => isOwner || lead.is_yours || lead.can_take);
}

/** The way to work them out, for whoever needs them only once something is pressed. */
export function useOpportunityReader(): (today: string) => Opportunities {
  const { isSample, clients, listings, valuations, marketRecords, decisions, updateDecisions, opportunitySettings } = useAgency();
  const { recordOf } = useAgencyProperties();
  const { isLoading, isAccountUnavailable } = useWorkspace();
  const typicalOf = useOwnTypicalDays(recordOf);
  const team = useTeam();
  const leads = useOpenLeads();
  const { own: ownOffices } = useOwnOffices();
  return (today) => {
    const { items, forSaleElsewhere, uncheckedCount, restingCount } = agencyOpportunities({ settings: settingsOf(opportunitySettings), clients, listings, valuations, marketRecords, recordOf, typicalOf, leads, ownOffices, today });
    const isPastUnchecked = !isSample && (isLoading || isAccountUnavailable) && listings.some(({ propertyId }) => propertyId !== null && !isLocalId(propertyId) && recordOf(propertyId) === null);
    return {
      items: withDecisions(items.filter(({ reminder }) => reminder === undefined || !isPastUnchecked), decisions).map((item) => ({ ...item, assignee: item.holder !== undefined ? item.holder : onTeam(item.assignee, team) })),
      forSaleElsewhere,
      uncheckedCount,
      restingCount,
      isLoading: !isSample && isLoading,
      isPastUnchecked,
      save: (item, change) => updateDecisions((list) => decide(list, { id: item.id, title: item.kind === "share" ? `${OPPORTUNITY_RULES.share.label}: ${item.property}` : item.kind === "ended" ? `${OPPORTUNITY_RULES.ended.label}: ${item.property}` : OPPORTUNITY_RULES[item.kind].label }, { ...carriedOver(item, list), ...change }, today)),
    };
  };
}

export const useOpportunities = (today: string): Opportunities => useOpportunityReader()(today);

/** Who an opportunity can be given to: the agency's team, then the agents named on its listings. */
export function useAssignees(): AssigneeOption[] {
  const { listings } = useAgency();
  const team = useTeam();
  const { branding } = useAgencyIdentity();
  const named = [branding?.contact_name ?? "", ...listings.map(({ agent }) => agent)].filter((name) => name !== "");
  return [...team, ...Array.from(new Set(named)).filter((name) => memberNamed(team, name) === null).map((name) => ({ id: null, name, label: name, isYou: false, teamId: null }))];
}

/** Opens what an opportunity is about. */
export function useOpenOpportunity(onNavigate: PanelProps["onNavigate"]): (target: OpportunityTarget) => void {
  const { marketChoice, setMarketChoice, setChosenId, setChosenListingId, setChosenValuationId, requestValuation, setChosenLeadId } = useAgency();
  return (target) => {
    if (target.kind === "listing") {
      setChosenListingId(target.id);
      onNavigate("listings");
    } else if (target.kind === "client") {
      setChosenId(target.id);
      onNavigate("clients");
    } else if (target.kind === "market") {
      setMarketChoice({ ...marketChoice, area: target.area });
      onNavigate("market_records");
    } else if (target.kind === "competitors") {
      setMarketChoice({ ...marketChoice, area: target.area });
      onNavigate("competitors");
    } else if (target.kind === "lead") {
      setChosenLeadId(target.id);
      onNavigate("leads");
    } else {
      if (target.kind === "valuation") setChosenValuationId(target.id);
      else requestValuation({ clientId: target.clientId, propertyId: target.propertyId });
      onNavigate("valuations");
    }
  };
}
