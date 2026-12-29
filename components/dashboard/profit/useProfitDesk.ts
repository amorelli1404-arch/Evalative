"use client";

/**
 * components/dashboard/profit/useProfitDesk.ts
 *
 * Everything the profit page works with, worked out once from what the owners
 * entered: every deal's result, who the agents are, and the closed deals the
 * workspace knows that are not entered yet.
 */

import { useMemo } from "react";
import { describeSyncError } from "../../../lib/agency/sharedSession";
import { ApiError } from "../../../lib/api/client";
import type { ProfitChange } from "../../../lib/api/profit";
import { localDay } from "../../../lib/followUps";
import { profitBook, type ProfitBook } from "../../../lib/profit/agentProfit";
import { dealsToEnter, type ClosedDeal } from "../../../lib/profit/closedDeals";
import type { AgentRef, ProfitRecords } from "../../../lib/profit/types";
import { useAgency } from "../agency/AgencyProvider";
import { useAgencyProperties } from "../agency/useAgencyProperties";

/** Answers what went wrong, or null once it is saved. `isForm` when an open form sends it; a deletion from a list has the newest version. */
export type SaveProfit = (changes: readonly ProfitChange[], isForm?: boolean) => Promise<string | null>;

export interface ProfitDesk {
  records: ProfitRecords;
  book: ProfitBook;
  people: readonly AgentRef[];
  toEnter: readonly ClosedDeal[];
  today: string;
  team: readonly AgentRef[];
  save: SaveProfit;
  /** Reads everything again, for what another owner entered meanwhile. */
  reread: () => Promise<ProfitRecords | undefined>;
}

const NAME_KEY = "name:";
const CONFLICT = 409;

export function useProfitDesk(records: ProfitRecords, team: readonly AgentRef[], send: (changes: readonly ProfitChange[]) => Promise<void>, reread: ProfitDesk["reread"]): ProfitDesk {
  const { listings, clients, isSample } = useAgency();
  const { recordOf } = useAgencyProperties();
  const today = localDay(new Date());
  const teamKey = team.map(({ id, name }) => `${id} ${name}`).join("\n");
  // The team is made anew on every render, so what it says is compared.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const people = useMemo(() => team, [teamKey]);
  const book = useMemo(() => profitBook(records, people), [records, people]);
  const everybody = useMemo(
    () => Array.from(book.names).map(([key, name]): AgentRef => ({ id: key.startsWith(NAME_KEY) ? null : key, name })).sort((a, b) => a.name.localeCompare(b.name)),
    [book],
  );
  const toEnter = useMemo(
    () => (isSample ? [] : dealsToEnter({ listings, clients, team: people, addressOf: (id) => recordOf(id)?.title ?? null }, records.deals, today)),
    [isSample, listings, clients, people, recordOf, records, today],
  );
  const save: SaveProfit = async (changes, isForm = changes.some(({ data }) => data !== null)) => {
    try {
      await send(changes);
      return null;
    } catch (err) {
      const text = describeSyncError(err);
      // The form still holds what it was opened with, so sending it again would be refused again.
      const isOldForm = err instanceof ApiError && err.status === CONFLICT && isForm && changes.some(({ version }) => version !== null);
      return isOldForm ? `${text} Cancel this form and open it again to see what changed.` : text;
    }
  };
  return { records, book, people: everybody, toEnter, today, team: people, save, reread };
}
