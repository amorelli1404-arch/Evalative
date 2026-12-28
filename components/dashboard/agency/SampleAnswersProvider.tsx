"use client";

/**
 * components/dashboard/agency/SampleAnswersProvider.tsx
 *
 * The sample agency's leads and deals, for the same pages an agency uses
 * (lib/api/sampleAnswers.ts). A change lasts for the visit, like a change to
 * the other sample records. They go away with the rest of the sample.
 */

import { useMemo, useRef, useState, type ReactNode } from "react";
import type { TimedLeadList } from "../../../lib/api/hooks";
import type { Lead, LeadChanges, LeadListStatus } from "../../../lib/api/leads";
import { SampleAnswersContext, type SampleAnswers } from "../../../lib/api/sampleAnswers";
import { localDay } from "../../../lib/followUps";
import { isUnanswered } from "../../../lib/leads";
import type { ProfitRecords } from "../../../lib/profit/types";
import { contacted, givenTo, heldAsSpam, leadsIn, notSpam, sampleLeadSummary, sampleLeads } from "../../../lib/sampleLeads";
import { sampleProfit, withProfitChanges } from "../../../lib/sampleProfit";
import { ALEX, SAMPLE_AGENCY_ID, SAMPLE_TEAM } from "../../../lib/sampleTeam";

interface SampleWork {
  startedAt: string;
  leads: readonly Lead[];
  profit: ProfitRecords;
}

const ACCOUNT: SampleAnswers["account"] = { agencyId: SAMPLE_AGENCY_ID, isOwner: true, myId: ALEX.id, team: SAMPLE_TEAM };

function newWork(): SampleWork {
  const now = new Date();
  return { startedAt: now.toISOString(), leads: sampleLeads(now), profit: sampleProfit(localDay(now)) };
}

export default function SampleAnswersProvider({ isSample, children }: { isSample: boolean; children: ReactNode }) {
  const [work, setWork] = useState<SampleWork | null>(null);
  // Set while rendering, so no page says for a moment that there is nothing.
  if (isSample && work === null) setWork(newWork());
  const latest = useRef(work);
  latest.current = work;

  const changes = useMemo(() => {
    const change = (id: string, next: (lead: Lead, now: Date) => Lead): Promise<Lead> => {
      const lead = latest.current?.leads.find((one) => one.id === id);
      if (lead === undefined) return Promise.reject(new Error("This lead is not here any more."));
      const after = next(lead, new Date());
      setWork((current) => current && { ...current, leads: current.leads.map((one) => (one.id === id ? after : one)) });
      return Promise.resolve(after);
    };
    const changeLeads: LeadChanges = {
      contact: (id, kind, note) => change(id, (lead, now) => contacted(lead, kind, note, now)),
      take: (id) => change(id, (lead, now) => givenTo(lead, ALEX, now)),
      assign: (id, memberId) => change(id, (lead, now) => givenTo(lead, SAMPLE_TEAM.find((member) => member.id === memberId) ?? ALEX, now)),
      linkListing: (id, listingKey) => change(id, (lead) => ({ ...lead, listing_key: listingKey })),
      markSpam: (id) => change(id, heldAsSpam),
      markNotSpam: (id) => change(id, notSpam),
      remove: async (id) => setWork((current) => current && { ...current, leads: current.leads.filter((one) => one.id !== id) }),
    };
    const saveProfit: SampleAnswers["saveProfit"] = async (list) => setWork((current) => current && { ...current, profit: withProfitChanges(current.profit, list, new Date()) });
    return { changeLeads, saveProfit };
  }, []);

  const value = useMemo((): SampleAnswers | null => {
    if (!isSample || work === null) return null;
    const { startedAt, leads, profit } = work;
    const listOf = (status: LeadListStatus): TimedLeadList => ({ leads: leadsIn(leads, status), unanswered_count: leads.filter(isUnanswered).length, is_on: true, now: startedAt, clockAheadMs: 0 });
    return { ...changes, account: ACCOUNT, profit, leadSummary: sampleLeadSummary(leads), leads: { open: listOf("open"), answered: listOf("answered"), spam: listOf("spam"), all: listOf("all") } };
  }, [isSample, work, changes]);

  return <SampleAnswersContext.Provider value={value}>{children}</SampleAnswersContext.Provider>;
}
