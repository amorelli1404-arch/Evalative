"use client";

/**
 * components/dashboard/decisions/useDecisionChoice.ts
 *
 * What the decisions view shows: the opening question, one decision on its
 * own, or all four side by side. The address holds the choice, so it can be
 * linked to and Back returns to where the reader was. An address without one
 * asks new readers, and shows everyone else all four.
 */

import { useCallback, useEffect, useState } from "react";
import { hasSeenGuide, markGuideSeen } from "../../../lib/decisionGuide";
import { ADDRESS_WRITTEN_EVENT, buildDecisionHref, decisionChoiceFromSearch, type DecisionChoice } from "../../../lib/viewUrl";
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
    // The menu can open this view on another decision while it is already open.
    window.addEventListener(ADDRESS_WRITTEN_EVENT, read);
    return () => {
      window.removeEventListener("popstate", read);
      window.removeEventListener(ADDRESS_WRITTEN_EVENT, read);
    };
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
    // An address without a decision showed all four until now. It is about to mean the question, so the page being left says what it was.
    if (readAddress() === null) window.history.replaceState(null, "", buildDecisionHref(window.location, "all"));
    setIsAsking(true);
    write(null);
  }, [write]);

  return { choice: inAddress ?? (isAsking ? null : "all"), choose, askAgain };
}
