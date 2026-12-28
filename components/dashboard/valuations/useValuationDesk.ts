"use client";

/**
 * components/dashboard/valuations/useValuationDesk.ts
 *
 * Every change to a valuation, with what to tell the agent. A change is
 * stored as it is made. One that this browser refused to keep comes back as
 * a sentence, for the field or form it was made in.
 */

import { useState } from "react";
import { localDay } from "../../../lib/followUps";
import { MAX_VALUATIONS, addValuation, approveValuation, updateValuation, type Valuation, type ValuationChange, type ValuationDetails } from "../../../lib/valuations";
import { useAgency, type Removal } from "../agency/AgencyProvider";
import type { DeskStatus } from "../listings/useListingDesk";
import { afterRemoval } from "../removed/removedText";

const NOT_KEPT = "This browser refused to keep the change, so nothing was saved. Its storage may be full or blocked.";
const NO_STATUS: DeskStatus = { text: "", isShown: false };

export function useValuationDesk() {
  const { valuations, isSample, updateValuations, removeRecord, setChosenValuationId } = useAgency();
  const [status, setStatus] = useState<DeskStatus>(NO_STATUS);

  const add = (details: ValuationDetails): string | null => {
    if (!isSample && valuations.length >= MAX_VALUATIONS) return `You can keep up to ${MAX_VALUATIONS.toLocaleString("en-US")} valuations. Remove one to add another.`;
    const id = `valuation-${crypto.randomUUID()}`;
    if (!updateValuations((list) => addValuation(list, details, id, new Date()))) return NOT_KEPT;
    setStatus({ text: "The valuation was started. It is saved as you go.", isShown: false });
    setChosenValuationId(id);
    return null;
  };

  /** One change made in place. `change` is given the valuation as it is now. */
  const patch = (valuation: Valuation, change: (current: Valuation) => ValuationChange, message: string): string | null => {
    if (!updateValuations((list) => updateValuation(list, valuation.id, change, new Date()))) return NOT_KEPT;
    setStatus({ text: message, isShown: false });
    return null;
  };

  const approve = (valuation: Valuation): string | null => {
    const now = new Date();
    if (!updateValuations((list) => approveValuation(list, valuation.id, localDay(now), now))) return NOT_KEPT;
    setStatus({ text: "The valuation is approved. The listing presentation is below.", isShown: false });
    return null;
  };

  const remove = (valuation: Valuation, isWithoutCopy: boolean): Removal => {
    const removal = removeRecord("valuation", valuation.id, isWithoutCopy);
    if (removal === "noRoom") return removal;
    setStatus({ text: removal === "refused" ? NOT_KEPT : afterRemoval(`The valuation of ${valuation.property.address}`, removal), isShown: true });
    if (removal === "refused") return removal;
    setChosenValuationId(null);
    return removal;
  };

  return { valuations, status, clearStatus: () => setStatus(NO_STATUS), say: (text: string) => setStatus({ text, isShown: true }), add, patch, approve, remove };
}

export type ValuationDesk = ReturnType<typeof useValuationDesk>;
/** Changes the valuation on screen. Returns what went wrong, or null. */
export type PatchValuation = (change: (current: Valuation) => ValuationChange, message: string) => string | null;
