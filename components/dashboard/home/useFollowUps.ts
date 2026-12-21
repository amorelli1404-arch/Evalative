"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { FOLLOW_UPS_KEY, parseFollowUps, type FollowUp } from "../../../lib/followUps";
import { browserStore } from "../usePersistedAssumptions";

/** The user's reminders, kept in this browser. `isKept` is false when the browser refused to store the last change. */
export function useFollowUps() {
  const [items, setItems] = useState<FollowUp[]>([]);
  const [isKept, setIsKept] = useState(true);
  const latest = useRef(items);

  useEffect(() => {
    const load = () => {
      try {
        latest.current = parseFollowUps(browserStore.getItem(FOLLOW_UPS_KEY));
        setItems(latest.current);
      } catch {
        setIsKept(false);
      }
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === FOLLOW_UPS_KEY) load();
    };
    load();
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const update = useCallback((change: (list: FollowUp[]) => FollowUp[]) => {
    latest.current = change(latest.current);
    setItems(latest.current);
    try {
      browserStore.setItem(FOLLOW_UPS_KEY, JSON.stringify(latest.current));
      setIsKept(true);
    } catch {
      setIsKept(false);
    }
  }, []);

  return { items, update, isKept };
}
