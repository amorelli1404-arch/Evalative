"use client";

import { useCallback, useEffect, useState, type RefObject } from "react";
import { useAgencyAccount, useSyncStatus } from "../../agency/AgencyAccountProvider";

export interface UnsavedStop {
  /** Why the person has not left yet. Null again once everything is saved. */
  held: string | null;
  /** Saves what is waiting. Answers true, and says why, when some of it could not be saved. */
  stopIfUnsaved: () => Promise<boolean>;
}

/** Stops somebody who is leaving while changes are not saved: afterwards nothing can be sent to the agency any more. */
export function useUnsavedStop(row: RefObject<HTMLElement | null>): UnsavedStop {
  const { session } = useAgencyAccount();
  const { unsaved } = useSyncStatus(session);
  const [held, setHeld] = useState<string | null>(null);

  const stopIfUnsaved = useCallback(async (): Promise<boolean> => {
    await session?.sync();
    const { unsaved: left, problem } = session?.getStatus() ?? { unsaved: 0, problem: null };
    const isStopped = problem !== null && left > 0;
    setHeld(isStopped ? `${problem} ${left === 1 ? "1 change is" : `${left} changes are`} not saved yet, so you have not left.` : null);
    return isStopped;
  }, [session]);

  // Saved in the meantime: the sentence is no longer true, and the button beside it goes with it.
  useEffect(() => {
    if (held === null || unsaved > 0) return;
    const pressed = document.activeElement;
    if (pressed?.closest("[data-held]") && row.current?.contains(pressed)) row.current.focus();
    setHeld(null);
  }, [held, unsaved, row]);

  return { held, stopIfUnsaved };
}
