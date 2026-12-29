"use client";

/**
 * components/dashboard/agency/useGiveWork.ts
 *
 * Gives one piece of work to a colleague, with all that goes along. The
 * server decides whether it may be given and what goes with it.
 */

import { describeSyncError } from "../../../lib/agency/sharedSession";
import type { WorkItem } from "../../../lib/api/agency";
import { useWorkspace } from "../workspace/WorkspaceProvider";
import { useAgencyAccount } from "./AgencyAccountProvider";
import { useWorkScope } from "./useWorkScope";

const NOT_HERE = "This is not available here.";
const NOT_SENT = "It has not reached your agency's workspace yet. Check your connection.";

/** Answers what went wrong, or null once it is given. `isNew`: it was only just added, so it has to arrive there first. */
export type GiveWork = (item: WorkItem, personId: string, isNew?: boolean) => Promise<string | null>;

export function useGiveWork(): GiveWork {
  const { state, session, api } = useAgencyAccount();
  const { refresh } = useWorkspace();
  const isApart = useWorkScope() !== null;

  /** Twice: the first may be one that was already under way. The homes go along, and are not among the records. */
  const readAgain = async (): Promise<void> => {
    await session?.sync();
    await session?.sync();
    if (isApart) await refresh();
  };

  return async (item, personId, isNew = false) => {
    if (session === null || api === null || !state?.agency) return NOT_HERE;
    try {
      // What was just typed goes first, so the colleague gets it as it is here.
      await session.sync();
      if (isNew && item.kind !== "home") {
        await session.sync();
        const record = { kind: item.kind, key: item.key };
        if (session.savedVersionOf(record) === null) return NOT_SENT;
      }
      await api.moveWork(state.agency.id, personId, [item]);
    } catch (err) {
      return describeSyncError(err);
    }
    void readAgain();
    return null;
  };
}
