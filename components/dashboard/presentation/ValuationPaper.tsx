"use client";

/**
 * components/dashboard/presentation/ValuationPaper.tsx
 *
 * What the last step of a valuation and Reports have in common: the state of
 * a presentation in words, what to know before printing, and the paper.
 */

import { useCallback, useState, type ReactNode } from "react";
import type { PresentationStatus } from "../../../lib/presentedValuation";
import { Notice, SecondaryButton } from "../cards";
import { dayText } from "../listings/listingText";
import styles from "../reportStudio.module.css";
import { SHADOW } from "../theme";
import PresentationPaper, { PresentationPrintLayer } from "./PresentationPaper";
import type { ValuationPresentationState } from "./useValuationPresentation";

export function presentationText(status: PresentationStatus): string {
  if (status.kind === "draft") return "Draft, not approved";
  return status.kind === "approved" ? `Approved ${dayText(status.on)}` : `Out of date, approved ${dayText(status.on)}`;
}

export const WAITING_FOR_AREA = "Loading the market figures. You can print when they are in.";

/** Printing with today's date on it. `layer` belongs anywhere in the page while it prints. */
export function usePaperPrint({ report, refreshDate }: ValuationPresentationState): { print: () => void; layer: ReactNode } {
  const [isPrinting, setIsPrinting] = useState(false);
  const finish = useCallback(() => setIsPrinting(false), []);
  return {
    print: () => {
      refreshDate();
      setIsPrinting(true);
    },
    layer: isPrinting && report !== null ? <PresentationPrintLayer report={report} onDone={finish} /> : null,
  };
}

export function PaperNotices({ state, onOpenSettings }: { state: ValuationPresentationState; onOpenSettings: () => void }) {
  const { missingIdentity: missing, hasAreaFailed, isPending, retry } = state;
  return (
    <>
      {isPending && (
        <Notice role="status" title="This property is still being looked up" className="no-print">The market summary has more in it when the lookup is done.</Notice>
      )}
      {hasAreaFailed && (
        <Notice tone="warning" role="status" title="Some market figures could not be loaded" className="no-print" actions={<SecondaryButton size="md" onClick={retry}>Try again</SecondaryButton>}>The market summary leaves them out.</Notice>
      )}
      {missing.length > 0 && (
        <Notice tone="warning" title={`Your ${missing.join(" and ")} ${missing.length > 1 ? "are" : "is"} not on it`} className="no-print" actions={<SecondaryButton size="md" onClick={onOpenSettings}>Add in Settings</SecondaryButton>}>It prints without {missing.length > 1 ? "them" : "it"}.</Notice>
      )}
    </>
  );
}

export function PaperSheet({ report }: Pick<ValuationPresentationState, "report">) {
  if (report === null) return null;
  return <div className={`w-full ${styles.sheet}`} style={{ boxShadow: SHADOW.sheet }}><PresentationPaper report={report} /></div>;
}
