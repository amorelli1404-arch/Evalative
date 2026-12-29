"use client";

/**
 * components/dashboard/removed/useRemovedRecords.ts
 *
 * The clients, listings or valuations that can still be brought back. In an
 * agency they come from the server, asked for once the list is opened;
 * otherwise from the copies in this browser (lib/removedRecords.ts). Bringing
 * one back puts it on its list like any other change, so both kinds of
 * storage save it the usual way.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { describeSyncError } from "../../../lib/agency/sharedSession";
import { workspaceStorage } from "../../../lib/agency/workspaceStorage";
import type { AgencyApi } from "../../../lib/api/agency";
import { ApiError } from "../../../lib/api/client";
import type { IsSamePerson } from "../../../lib/clients";
import { localDay } from "../../../lib/followUps";
import { forgetRemoved, readRemoved, readRemovedRecord, restoreClient, restoreListing, restoreValuation, type RemovableKind, type RemovedRecord, type Restored } from "../../../lib/removedRecords";
import { useAgencyAccount } from "../agency/AgencyAccountProvider";
import { useAgency } from "../agency/AgencyProvider";
import { useClientPeople } from "../agency/useWorkScope";
import { useProfile } from "../workspace/ProfileProvider";

const NOT_KEPT = "This browser refused to keep the change, so nothing was brought back. Its storage may be full or blocked.";
const NOT_DELETED = "This browser did not allow the copy to be deleted. You can clear this site's data in the browser settings.";
const NOT_AVAILABLE = "This list is not available right now. Nothing is lost.";
const NO_LONGER_THERE = "This is no longer under Recently deleted.";
const NOT_HERE = "This is not available here.";
const STATUS_NOT_FOUND = 404;

/** What to tell the person: why it did not work, or what is different about the record now. */
export type Outcome = { problem: string } | { note: string | null };

type ChangeList<T> = (change: (list: readonly T[]) => T[]) => boolean;

/** Puts one record back into the list as it is at this moment. */
function putBack<T>(changeList: ChangeList<T>, restore: (list: readonly T[]) => Restored<T>): Outcome {
  const results: Restored<T>[] = [];
  const isKept = changeList((list) => {
    const result = restore(list);
    results.push(result);
    return "problem" in result ? [...list] : result.list;
  });
  const [result] = results;
  if (result !== undefined && "problem" in result) return { problem: result.problem };
  return isKept && result !== undefined ? { note: result.note } : { problem: NOT_KEPT };
}

interface Found {
  records: readonly RemovedRecord[];
  /** The agency has more than the server lists at once. */
  hasMore: boolean;
  problem: string | null;
}

/** What the agency's server still has of one kind. */
async function readFromServer(api: AgencyApi, agencyId: string, kind: RemovableKind): Promise<Omit<Found, "problem">> {
  const { records, has_more: hasMore } = await api.listRemoved(agencyId, kind);
  const read = records.map(({ data, removed_at: removedAt, removed_by: removedBy }) => readRemovedRecord({ kind, data, removedAt, removedBy }));
  return { records: read.filter((record): record is RemovedRecord => record !== null), hasMore };
}

/** A server that does not have the list yet answers "Not Found", which says nothing to the person. */
const describeListError = (err: unknown): string => (err instanceof ApiError && err.status === STATUS_NOT_FOUND ? NOT_AVAILABLE : describeSyncError(err));

export interface RemovedRecords extends Found {
  isLoading: boolean;
  isShared: boolean;
  /** In an agency only an owner may delete for good. The server decides; this only leaves out what it would refuse. */
  canDelete: boolean;
  reload: () => void;
  restore: (record: RemovedRecord) => Promise<Outcome>;
  /** Returns what went wrong, or null. */
  deleteForGood: (record: RemovedRecord) => Promise<string | null>;
}

/** Whether the list has been opened decides when the agency's server is asked. */
export function useRemovedRecords(kind: RemovableKind, isOpen: boolean): RemovedRecords {
  const { state, session, api } = useAgencyAccount();
  const { accountId } = useProfile();
  const { clientsOf } = useClientPeople();
  const { clients, listings, valuations, isSample, updateClients, updateListings, updateValuations } = useAgency();
  const [found, setFound] = useState<Found | null>(null);
  const turn = useRef(0);
  const agencyId = state?.agency?.id ?? null;
  const live: readonly { id: string }[] = { client: clients, listing: listings, valuation: valuations }[kind];
  // Asked again when something was removed or added, not for every change to a record.
  const liveKey = useMemo(() => live.map(({ id }) => id).join("|"), [live]);

  const load = useCallback(async (): Promise<void> => {
    turn.current += 1;
    const mine = turn.current;
    if (session === null) {
      setFound({ records: readRemoved(workspaceStorage, accountId, new Date()).filter((record) => record.kind === kind), hasMore: false, problem: null });
      return;
    }
    if (!isOpen || api === null || agencyId === null) return;
    try {
      // Twice: a removal is sent a moment later, and the first may be one that was under way before it.
      await session.sync();
      await session.sync();
      const answer = await readFromServer(api, agencyId, kind);
      if (turn.current === mine) setFound({ ...answer, problem: null });
    } catch (err) {
      if (turn.current === mine) setFound((now) => ({ records: now?.records ?? [], hasMore: now?.hasMore ?? false, problem: describeListError(err) }));
    }
  }, [session, api, agencyId, accountId, kind, isOpen]);
  useEffect(() => { void load(); }, [load, liveKey]);

  const drop = (record: RemovedRecord) => setFound((now) => (now === null ? null : { ...now, records: now.records.filter(({ id }) => id !== record.id) }));

  /** A colleague may have brought it back, taken its name or deleted it for good since the list was fetched, so an agency's is read again. */
  const readAgain = async (listed: RemovedRecord): Promise<RemovedRecord | { problem: string }> => {
    if (session === null) return listed;
    if (api === null || agencyId === null) return { problem: NOT_HERE };
    await session.sync();
    try {
      const { records: current } = await readFromServer(api, agencyId, kind);
      const latest = current.find(({ id }) => id === listed.id);
      if (latest !== undefined) return latest;
      drop(listed);
      return { problem: NO_LONGER_THERE };
    } catch (err) {
      return { problem: describeListError(err) };
    }
  };

  /** The removed client's agent, where this page still knows who that was. Otherwise every name counts. */
  const sameAgent = (clientId: string): IsSamePerson | undefined => {
    const personId = session?.personOf({ kind: "client", key: encodeURIComponent(clientId) });
    return personId === undefined ? undefined : clientsOf(personId);
  };

  const restore = async (listed: RemovedRecord): Promise<Outcome> => {
    const record = await readAgain(listed);
    if ("problem" in record) return record;
    // The samples make way for the person's own first record, so they are nothing to compare it with.
    const own = <T>(list: readonly T[]): readonly T[] => (isSample ? [] : list);
    const outcome =
      record.kind === "client" ? putBack(updateClients, (list) => restoreClient(own(list), record.data, sameAgent(record.id)))
      : record.kind === "listing" ? putBack(updateListings, (list) => restoreListing(own(list), record.data, localDay(new Date())))
      : putBack(updateValuations, (list) => restoreValuation(own(list), record.data));
    if ("problem" in outcome) return outcome;
    // A copy that could not be deleted does no harm: what is on the list again is left out below.
    if (session === null) forgetRemoved(workspaceStorage, accountId, kind, record.id, new Date());
    drop(record);
    return outcome;
  };

  const deleteForGood = async (record: RemovedRecord): Promise<string | null> => {
    if (session === null) {
      if (!forgetRemoved(workspaceStorage, accountId, kind, record.id, new Date())) return NOT_DELETED;
    } else {
      if (api === null || agencyId === null) return NOT_HERE;
      try {
        await api.deleteRemoved(agencyId, kind, encodeURIComponent(record.id));
      } catch (err) {
        return describeSyncError(err);
      }
    }
    drop(record);
    return null;
  };

  const records = useMemo(() => {
    const ids = new Set(liveKey.split("|"));
    return (found?.records ?? []).filter((record) => !ids.has(record.id));
  }, [found, liveKey]);

  return { records, hasMore: found?.hasMore ?? false, problem: found?.problem ?? null, isLoading: found === null, isShared: session !== null, canDelete: session === null || state?.role === "owner", reload: () => { void load(); }, restore, deleteForGood };
}
