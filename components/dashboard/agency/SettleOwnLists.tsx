"use client";

import { useEffect } from "react";
import { settleOwnLists } from "../../../lib/agency/ownLists";
import { announceStoredChange } from "../../../lib/agency/workspaceStorage";
import { useAccountId } from "./useAccountId";

/**
 * Puts the lists from before accounts had their own under the name they
 * belong to (lib/agency/ownLists.ts). It stands before the pages, so it is
 * done before the first one reads anything. It works on this browser's own
 * storage, also for somebody in an agency: what they bring in comes from there.
 */
export default function SettleOwnLists() {
  const accountId = useAccountId();
  useEffect(() => {
    if (accountId === undefined) return;
    try {
      const { localStorage } = window;
      announceStoredChange(settleOwnLists(localStorage, Object.keys(localStorage), accountId));
    } catch {
      // Storage is blocked or full: the lists stay as they are, and the next visit tries again.
    }
  }, [accountId]);
  return null;
}
