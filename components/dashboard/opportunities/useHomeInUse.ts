"use client";

/**
 * components/dashboard/opportunities/useHomeInUse.ts
 *
 * Where an agency keeps work apart, an agent cannot see that a colleague
 * already works on a home. The service is asked before they approach its
 * owner, once for each opportunity that is opened. It never says who.
 */

import { useRef, useState } from "react";
import { askWhom } from "../../../lib/agency/workScope";
import { useAgencyAccount } from "../agency/AgencyAccountProvider";
import { useWorkScope } from "../agency/useWorkScope";

/** "unknown": it could not be asked, which is not a no. */
export type HomeAnswer = "free" | "inUse" | "unknown";

interface Said {
  title: string;
  text: string;
}

/** What to say about an answer. Nothing for a home nobody works on. */
const wordsFor = (answer: HomeAnswer | null, whom: string): Said | null => {
  if (answer === "inUse") return { title: `Your agency already works on this home. ${whom}`, text: "Do this before you contact the owner." };
  if (answer === "unknown") return { title: "We could not check whether your agency already works on this home.", text: `${whom} Do this before you contact the owner.` };
  return null;
};

export interface HomeCheck {
  /** An owner sees all the work, and so does everybody where it is not kept apart. */
  isNeeded: boolean;
  isAsking: boolean;
  /** Null until it is asked. */
  answer: HomeAnswer | null;
  /** What to tell the person about it; null while there is nothing to say. */
  said: Said | null;
  ask: (addresses: readonly string[]) => Promise<HomeAnswer>;
}

export function useHomeInUse(): HomeCheck {
  const { state, api } = useAgencyAccount();
  const scope = useWorkScope();
  const asked = useRef<Promise<HomeAnswer> | null>(null);
  const [answer, setAnswer] = useState<HomeAnswer | null>(null);
  const [isAsking, setIsAsking] = useState(false);
  const agencyId = state?.agency?.id ?? null;

  const askNow = async (addresses: readonly string[]): Promise<HomeAnswer> => {
    if (api === null || agencyId === null) return "unknown";
    try {
      const answers = await Promise.all(addresses.map((address) => api.isHomeInUse(agencyId, address)));
      return answers.some(({ is_in_use: isInUse }) => isInUse) ? "inUse" : "free";
    } catch {
      // Said on the page as "could not check": the person still has to ask somebody.
      return "unknown";
    }
  };
  const ask = async (addresses: readonly string[]): Promise<HomeAnswer> => {
    if (asked.current === null) {
      setIsAsking(true);
      asked.current = askNow(addresses);
    }
    const found = await asked.current;
    setAnswer(found);
    setIsAsking(false);
    return found;
  };
  return { isNeeded: scope === "own" || scope === "team", isAsking, answer, said: wordsFor(answer, askWhom(scope)), ask };
}
