"use client";

/**
 * lib/api/sampleAnswers.ts
 *
 * What the leads and profit hooks (lib/api/hooks.ts) answer while the sample
 * agency is on the screen: made-up records, which change for the visit only.
 * Nothing is asked of the service or sent to it. Null everywhere else, and
 * then every hook asks the service as usual.
 */

import { createContext } from "react";
import type { ProfitRecords } from "../profit/types";
import type { TimedLeadList } from "./hooks";
import type { LeadChanges, LeadListStatus, LeadSummary } from "./leads";
import type { ProfitChange } from "./profit";

export interface SampleAnswers {
  /** The reader as an owner of the sample agency. */
  account: { agencyId: string; isOwner: true; myId: string; team: readonly { id: string; name: string }[] };
  leads: Readonly<Record<LeadListStatus, TimedLeadList>>;
  leadSummary: LeadSummary;
  changeLeads: LeadChanges;
  profit: ProfitRecords;
  saveProfit: (changes: readonly ProfitChange[]) => Promise<void>;
}

export const SampleAnswersContext = createContext<SampleAnswers | null>(null);
