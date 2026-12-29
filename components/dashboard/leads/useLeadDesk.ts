"use client";

/**
 * components/dashboard/leads/useLeadDesk.ts
 *
 * The agency's leads for the person signed in, and every change to one with
 * what to say about it. Whoever works in no agency has none. The sample has
 * made-up ones and never asks (lib/api/sampleAnswers.ts).
 */

import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { describeSyncError } from "../../../lib/agency/sharedSession";
import { nameToPick, sharedNames } from "../../../lib/agency/teamNames";
import { useAccountService } from "../../../lib/api/accountService";
import { myTeam } from "../../../lib/agency/workScope";
import type { AgencyTeam } from "../../../lib/api/agency";
import { useLeads, useRereadLeads, useRereadNotifications } from "../../../lib/api/hooks";
import { leadChanges, type LeadChanges } from "../../../lib/api/leads";
import { SampleAnswersContext } from "../../../lib/api/sampleAnswers";
import { isUnanswered } from "../../../lib/leads";
import { useAgencyAccount } from "../agency/AgencyAccountProvider";
import { useWorkScope } from "../agency/useWorkScope";

const MINUTE_MS = 60_000;

/** One of the agency's people, by what to call them where they are picked from. */
export interface LeadPerson {
  id: string;
  name: string;
  team_id?: string | null;
  is_you?: boolean;
}

export interface LeadAccount {
  /** Null for somebody who works in no agency. */
  agencyId: string | null;
  isOwner: boolean;
  /** The person's own id among the agency's people. */
  myId: string | null;
  team: readonly LeadPerson[];
  /** The agency's teams or offices, for finding people under them. */
  teams?: readonly AgencyTeam[];
  /** The agency keeps work apart, so a lead's client may be out of sight. */
  isApart?: boolean;
  /** For a manager, who hands out the leads of their own team there. */
  managedTeam?: LeadAccount["team"];
}

export function useLeadAccount(): LeadAccount {
  const { state } = useAgencyAccount();
  const scope = useWorkScope();
  const sample = useContext(SampleAnswersContext);
  if (sample !== null) return sample.account;
  if (!state?.agency) return { agencyId: null, isOwner: false, myId: null, team: [] };
  const shared = sharedNames(state.team);
  const named = (people: typeof state.team): LeadAccount["team"] => people.map((person) => ({ id: person.id, name: nameToPick(person, shared), team_id: person.team_id, is_you: person.is_you }));
  return {
    agencyId: state.agency.id,
    isOwner: state.role === "owner",
    myId: state.team.find((person) => person.is_you)?.id ?? null,
    team: named(state.team),
    teams: state.teams,
    isApart: scope !== null,
    managedTeam: scope === "team" ? named(myTeam(state.team)) : undefined,
  };
}

/** Null until the list is here. */
function useLoadedLeadCount(): number | null {
  const { agencyId, isOwner } = useLeadAccount();
  const { list } = useLeads(agencyId);
  if (!list) return null;
  return isOwner ? list.unanswered_count : list.leads.filter((lead) => lead.is_yours && isUnanswered(lead)).length;
}

/** How many leads wait for this person: every unanswered one for an owner, an agent's own otherwise. */
export const useLeadCount = (): number => useLoadedLeadCount() ?? 0;

/** The bell is read once an hour by itself, and a lead does not wait that long. Used once in the whole dashboard. */
export function useBellFollowsLeads(): void {
  const count = useLoadedLeadCount();
  const reread = useRereadNotifications();
  const last = useRef<number | null>(null);
  useEffect(() => {
    if (count === null) return;
    if (last.current !== null && last.current !== count) void reread();
    last.current = count;
  }, [count, reread]);
}

/** The service's clock, moved on once a minute: a count of seconds would keep a screen reader talking. */
export function useServiceNow(clockAheadMs: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), MINUTE_MS);
    return () => window.clearInterval(timer);
  }, []);
  // A fresh answer brings the time with it.
  useEffect(() => setNow(Date.now()), [clockAheadMs]);
  return now + clockAheadMs;
}

/** Makes a change to a lead. Answers what went wrong, or null once the lists show the change. */
export type RunLeadChange = (change: (leads: LeadChanges) => Promise<unknown>) => Promise<string | null>;

export function useLeadChange(agencyId: string | null): RunLeadChange {
  const { getToken } = useAccountService();
  const sample = useContext(SampleAnswersContext);
  const reread = useRereadLeads();
  return useCallback(async (change) => {
    if (agencyId === null) return "This is not available here.";
    let problem: string | null = null;
    try {
      await change(sample?.changeLeads ?? leadChanges(getToken, agencyId));
    } catch (err) {
      problem = describeSyncError(err);
    }
    // Also after a refusal: it usually means that a colleague was first.
    await reread();
    return problem;
  }, [agencyId, getToken, reread, sample]);
}
