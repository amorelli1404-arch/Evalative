"use client";

/**
 * components/dashboard/agency/useOwnQuestion.ts
 *
 * For somebody without an agency in a browser another account has used too:
 * the typed-in properties and tasks that carry no name, and the person's
 * answer about which are theirs. Theirs go to their own list. The others
 * stay where they are, for whoever they belong to, and are not asked about
 * again. An agency has the same question in its import (useBrowserWork.ts).
 */

import { useCallback, useEffect, useState } from "react";
import { answerOwn, askAgain, hasOtherAccount, unsureItems, type UnsureItem } from "../../../lib/agency/ownLists";
import { announceStoredChange } from "../../../lib/agency/workspaceStorage";
import { useIsShared } from "./AgencyAccountProvider";
import { useAccountId } from "./useAccountId";

interface Found {
  asked: readonly UnsureItem[];
  declined: readonly UnsureItem[];
}
const NOTHING: Found = { asked: [], declined: [] };
const ANSWERED_EVENT = "evalative:own-lists-answered";

export interface OwnQuestion extends Found {
  /** Takes the person's answer about all of them. False when the browser refused; nothing is lost then. */
  answer: (mine: ReadonlySet<string>) => boolean;
  lookAgain: () => boolean;
}

export function useOwnQuestion(): OwnQuestion {
  const accountId = useAccountId();
  const isShared = useIsShared();
  const owner = isShared ? null : accountId ?? null;
  const [found, setFound] = useState<Found>(NOTHING);

  const read = useCallback(() => {
    try {
      const { localStorage } = window;
      setFound(owner !== null && hasOtherAccount(localStorage, Object.keys(localStorage), owner) ? unsureItems(localStorage, owner) : NOTHING);
    } catch {
      // Storage is blocked: nothing was kept here.
      setFound(NOTHING);
    }
  }, [owner]);

  useEffect(() => {
    read();
    window.addEventListener("storage", read);
    window.addEventListener(ANSWERED_EVENT, read);
    return () => {
      window.removeEventListener("storage", read);
      window.removeEventListener(ANSWERED_EVENT, read);
    };
  }, [read]);

  const change = (make: (owner: string) => readonly string[]): boolean => {
    if (owner === null) return false;
    try {
      const keys = make(owner);
      if (keys.length > 0) announceStoredChange(keys);
      return true;
    } catch {
      return false;
    } finally {
      window.dispatchEvent(new Event(ANSWERED_EVENT));
    }
  };

  return {
    ...found,
    answer: (mine) => change((id) => answerOwn(window.localStorage, id, found.asked, mine)),
    lookAgain: () => change((id) => { askAgain(window.localStorage, id); return []; }),
  };
}
