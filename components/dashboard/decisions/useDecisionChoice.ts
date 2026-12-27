"use client";

/**
 * components/dashboard/decisions/useDecisionChoice.ts
 *
 * What the seller advice shows: both of its decisions side by side, or one
 * of them on its own. The address holds the choice, so
 * it can be linked to and Back returns to where the reader was. An address
 * without one shows both.
 */

import { useCallback, useEffect, useState } from "react";
import { ADDRESS_WRITTEN_EVENT, buildDecisionHref, sellerChoiceFromSearch, type SellerChoice } from "../../../lib/viewUrl";

const readAddress = (): SellerChoice => (typeof window === "undefined" ? "all" : sellerChoiceFromSearch(window.location.search));

export interface DecisionChoiceState {
  choice: SellerChoice;
  choose: (choice: SellerChoice) => void;
}

export function useDecisionChoice(): DecisionChoiceState {
  const [choice, setChoice] = useState(readAddress);

  useEffect(() => {
    const read = () => setChoice(readAddress());
    window.addEventListener("popstate", read);
    // The menu can open this view on another decision while it is already open.
    window.addEventListener(ADDRESS_WRITTEN_EVENT, read);
    return () => {
      window.removeEventListener("popstate", read);
      window.removeEventListener(ADDRESS_WRITTEN_EVENT, read);
    };
  }, []);

  const choose = useCallback((next: SellerChoice) => {
    window.history.pushState(null, "", buildDecisionHref(window.location, next));
    setChoice(next);
  }, []);

  return { choice, choose };
}
