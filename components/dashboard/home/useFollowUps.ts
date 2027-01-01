"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { followUpsKey, parseFollowUps, type FollowUp } from "../../../lib/followUps";
import { useAccountId } from "../agency/useAccountId";
import { browserStore } from "../usePersistedAssumptions";

const NONE: FollowUp[] = [];
type Owner = string | null | undefined;

/** The reminders of whoever is signed in, kept in this browser. `isKept` is false when the browser refused to store the last change. */
export function useFollowUps() {
  const accountId = useAccountId();
  const [stored, setStored] = useState<{ owner: Owner; items: FollowUp[] }>({ owner: undefined, items: NONE });
  const [isKept, setIsKept] = useState(true);
  const latest = useRef(stored);

  useEffect(() => {
    if (accountId === undefined) return undefined;
    const key = followUpsKey(accountId);
    const show = (items: FollowUp[]) => {
      latest.current = { owner: accountId, items };
      setStored(latest.current);
    };
    const load = () => {
      try {
        show(parseFollowUps(browserStore.getItem(key)));
      } catch {
        // Another account's are not to stay on the screen.
        if (latest.current.owner !== accountId) show(NONE);
        setIsKept(false);
      }
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === key) load();
    };
    load();
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [accountId]);

  const update = useCallback((change: (list: FollowUp[]) => FollowUp[]) => {
    const { owner, items } = latest.current;
    if (owner === undefined) {
      setIsKept(false);
      return;
    }
    latest.current = { owner, items: change(items) };
    setStored(latest.current);
    try {
      browserStore.setItem(followUpsKey(owner), JSON.stringify(latest.current.items));
      setIsKept(true);
    } catch {
      setIsKept(false);
    }
  }, []);

  // They belong to the account they were read for, never to the one signed in since.
  return { items: stored.owner === accountId ? stored.items : NONE, update, isKept };
}
