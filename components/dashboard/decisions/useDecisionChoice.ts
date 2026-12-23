"use client";

/**
 * components/dashboard/decisions/useDecisionChoice.ts
 *
 * What the decisions view shows: the opening question, one decision on its
 * own, or all four side by side. The address holds the choice, so it can be
 * linked to and Back returns to the question. An address without one asks
 * new readers, and shows everyone else all four.
 */

import { useCallback, useEffect, useState } from "react";
import { hasSeenGuide, markGuideSeen } from "../../../lib/decisionGuide";
import { buildDecisionHref, decisionChoiceFromSearch, type DecisionChoice } from "../../../lib/viewUrl";
import { browserStore } from "../usePersistedAssumptions";

const readAddress = (): DecisionChoice | null => (typeof window === "undefined" ? null : decisionChoiceFromSearch(window.location.search));

export interface DecisionChoiceState {
  /** Null while the reader is being asked. */
  choice: DecisionChoice | null;
  choose: (choice: DecisionChoice) => void;
  askAgain: () => void;
}

export function useDecisionChoice(): DecisionChoiceState {
  const [inAddress, setInAddress] = useState(readAddress);
  // Kept while the view is open: once asked, going Back to the question shows the question.
  const [isAsking, setIsAsking] = useState(() => typeof window !== "undefined" && !hasSeenGuide(browserStore));

  useEffect(() => {
    const read = () => setInAddress(readAddress());
    window.addEventListener("popstate", read);
    return () => window.removeEventListener("popstate", read);
  }, []);

  const write = useCallback((choice: DecisionChoice | null) => {
    window.history.pushState(null, "", buildDecisionHref(window.location, choice));
    setInAddress(choice);
  }, []);

  const choose = useCallback((choice: DecisionChoice) => {
    markGuideSeen(browserStore);
    write(choice);
  }, [write]);

  const askAgain = useCallback(() => {
    setIsAsking(true);
    write(null);
  }, [write]);

  return { choice: inAddress ?? (isAsking ? null : "all"), choose, askAgain };
}
