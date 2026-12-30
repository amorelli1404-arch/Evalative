"use client";

/**
 * components/dashboard/performance/usePerformance.ts
 *
 * Everything the page Agency performance works with, read once from the
 * agency's own records: the results behind each period (lib/agencyResults.ts),
 * the people they count for, and where a record leads.
 */

import { useMemo, useSyncExternalStore } from "react";
import { resultsBook, type ResultsBook } from "../../../lib/agencyResults";
import { localDay } from "../../../lib/followUps";
import { useAgencyAccount } from "../agency/AgencyAccountProvider";
import { useAgency } from "../agency/AgencyProvider";
import { useAgencyProperties } from "../agency/useAgencyProperties";
import type { LeadAccount } from "../leads/useLeadDesk";
import type { PanelProps } from "../PremiumDashboard";
import { useTodayActions } from "../today/useTodayActions";
import type { RecordLinks } from "./BehindRecords";

const neverChanges = () => () => undefined;
const noPeople = () => 0;

export interface Performance {
  book: ResultsBook;
  team: LeadAccount["team"];
  links: RecordLinks;
  today: string;
}

export function usePerformance({ team }: LeadAccount, onNavigate: PanelProps["onNavigate"]): Performance {
  const { clients, listings, valuations, marketRecords } = useAgency();
  const { recordOf } = useAgencyProperties();
  const { session } = useAgencyAccount();
  const { openListing, openValuation, openClient } = useTodayActions(onNavigate);
  const version = useSyncExternalStore(session?.subscribe ?? neverChanges, session?.getPeopleVersion ?? noPeople, noPeople);
  const today = localDay(new Date());
  const teamKey = team.map(({ id, name, team_id }) => `${id} ${name} ${team_id ?? ""}`).join("\n");
  // The team is made anew on every render, so what it says is compared.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const people = useMemo(() => team, [teamKey]);
  const book = useMemo(
    () => resultsBook({
      listings, valuations, marketRecords, today, team: people, homeOf: recordOf,
      assignedTo: (kind, id) => session?.personOf({ kind, key: encodeURIComponent(id) }) ?? null,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- version says when somebody else looks after something
    [listings, valuations, marketRecords, today, people, recordOf, session, version],
  );
  const names = useMemo(() => new Map(clients.map(({ id, name }) => [id, name])), [clients]);
  return {
    book, team: people, today,
    links: { openClient, clientName: (id) => names.get(id) ?? null, openRecord: ({ kind, id }) => (kind === "listing" ? openListing(id) : openValuation(id)) },
  };
}
