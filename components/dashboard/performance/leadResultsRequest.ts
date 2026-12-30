"use client";

/**
 * components/dashboard/performance/leadResultsRequest.ts
 *
 * The leads of one period as the service counted them. The sample's are
 * counted here from its made-up leads, and nothing is asked. A service from
 * before this has no such address and answers that it knows none, which is
 * not a failure: `isMissing` says so.
 */

import { useContext, useMemo } from "react";
import useSWR from "swr";
import { useAccountService } from "../../../lib/api/accountService";
import { ApiError } from "../../../lib/api/client";
import { getLeadResults, type LeadResults } from "../../../lib/api/leads";
import { SampleAnswersContext } from "../../../lib/api/sampleAnswers";
import { localDay } from "../../../lib/followUps";
import { sampleLeadResults } from "../../../lib/leadResults";
import type { Period } from "../../../lib/profit/periods";

/** Starts like the other lists of leads in lib/api/hooks.ts, so a change to a lead reads these again too. */
const LEADS_KEY = "agency:leads";
/** The path is also the one of a single lead, which cannot be read: then it is refused rather than not found. */
const NO_SUCH_ADDRESS: readonly number[] = [404, 405];

export interface LeadResultsRequest {
  results: LeadResults | undefined;
  error: unknown;
  isMissing: boolean;
  refresh: () => void;
}

/** Owners only: pass null for anybody else, and nothing is asked. */
export function useLeadResults(agencyId: string | null, { from, to }: Pick<Period, "from" | "to">): LeadResultsRequest {
  const { isOn, getToken } = useAccountService();
  const sample = useContext(SampleAnswersContext);
  const made = useMemo(() => {
    if (sample === null) return undefined;
    const dayOf = (iso: string): string => localDay(new Date(iso));
    return sampleLeadResults(sample.leads.all.leads, sample.account.team, { from, to }, dayOf, Intl.DateTimeFormat().resolvedOptions().timeZone);
  }, [sample, from, to]);
  const key = agencyId === null || sample !== null || !isOn ? null : [LEADS_KEY, agencyId, "results", from, to];
  const { data, error, mutate } = useSWR<LeadResults>(key, () => getLeadResults(getToken, agencyId as string, { from, to }));
  return {
    results: made ?? data, error, isMissing: error instanceof ApiError && NO_SUCH_ADDRESS.includes(error.status),
    refresh: () => void mutate(),
  };
}
