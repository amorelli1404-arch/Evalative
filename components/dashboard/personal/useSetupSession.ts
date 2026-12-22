"use client";

/**
 * components/dashboard/personal/useSetupSession.ts
 *
 * What this browser tab remembers of the signed-in person's setup
 * (lib/setupSession.ts).
 */

import { useCallback, useEffect, useState } from "react";
import { withMemoryFallback } from "../../../lib/ownDraft";
import { NO_SESSION, readSetupSession, writeSetupSession, type SetupSession } from "../../../lib/setupSession";
import { useProfile } from "../workspace/ProfileProvider";

const tabStore = withMemoryFallback({
  getItem: (key) => window.sessionStorage.getItem(key),
  setItem: (key, value) => window.sessionStorage.setItem(key, value),
  removeItem: (key) => window.sessionStorage.removeItem(key),
});

/** Makes the dashboard show the setup again, whatever homes there are. Also set the profile's status to "started". */
export function reopenSetup(accountId: string | null): void {
  writeSetupSession(tabStore, accountId, { isOpen: true, homeId: null });
}

export interface SetupSessionState {
  session: SetupSession;
  /** False until the tab's memory has been read for this account. */
  isRead: boolean;
  setSession: (change: Partial<SetupSession>) => void;
}

export function useSetupSession(): SetupSessionState {
  const { accountId, isReady } = useProfile();
  const [stored, setStored] = useState<{ accountId: string | null; session: SetupSession } | null>(null);
  useEffect(() => {
    if (isReady) setStored({ accountId, session: readSetupSession(tabStore, accountId) });
  }, [accountId, isReady]);
  const setSession = useCallback((change: Partial<SetupSession>) => {
    // From what is stored, not what was rendered: two changes can come from one click.
    const session = { ...readSetupSession(tabStore, accountId), ...change };
    setStored({ accountId, session });
    writeSetupSession(tabStore, accountId, session);
  }, [accountId]);
  const isRead = isReady && stored !== null && stored.accountId === accountId;
  return { session: isRead ? stored.session : NO_SESSION, isRead, setSession };
}
