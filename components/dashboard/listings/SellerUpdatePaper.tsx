"use client";

/**
 * components/dashboard/listings/SellerUpdatePaper.tsx
 *
 * One seller update that was prepared, as it prints, with the ways to hand it
 * on: print it, or open a draft in the agent's own mail program. Nothing is
 * sent from here.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import type { ReportBranding } from "../../../lib/api/client";
import { missingClient } from "../../../lib/agency/workScope";
import type { SellerUpdate } from "../../../lib/buyerActivity";
import { mailDraft, type Client } from "../../../lib/clients";
import type { PresentationDocument } from "../../../lib/listingPresentation";
import type { Listing } from "../../../lib/listings";
import { LONG_MESSAGE, sellerUpdateMessage } from "../../../lib/sellerUpdate";
import { useWorkScope } from "../agency/useWorkScope";
import { Notice, SecondaryButton } from "../cards";
import PresentationPaper, { PresentationPrintLayer } from "../presentation/PresentationPaper";
import { missingIdentity } from "../presentation/usePresentation";
import styles from "../reportStudio.module.css";
import { COLORS, SHADOW, TYPE } from "../theme";
import { PrimaryButton, TextAction } from "../ui";
import { dayText } from "./listingText";

const BODY = { ...TYPE.body, color: COLORS.ink } as const;
const MUTED = { ...TYPE.body, color: COLORS.inkMuted } as const;

export const PaperSheet = ({ report }: { report: PresentationDocument }) => (
  <div className={`w-full ${styles.sheet}`} style={{ boxShadow: SHADOW.sheet }}><PresentationPaper report={report} /></div>
);

interface EmailDraftProps {
  update: SellerUpdate;
  title: string;
  listing: Listing;
  client: Client | null;
  branding: ReportBranding | null;
}

/** Never for a client who asked not to be contacted, nor for one whose wish cannot be seen from here. */
function EmailDraft({ update, title, listing, client, branding }: EmailDraftProps) {
  const scope = useWorkScope();
  const [outcome, setOutcome] = useState("");
  if (client === null) {
    return <p style={MUTED}>{listing.clientId === null ? "Choose the client of this listing under Edit details to get an email draft too." : `The client is ${missingClient(scope).toLowerCase()}, so there is no email draft here.`}</p>;
  }
  if (client.doNotContact === true) return <p style={BODY}>{client.name} asked not to be contacted, so there is no email draft.</p>;
  const sender = [listing.agent || branding?.contact_name, branding?.agency_name].filter(Boolean).join("\n");
  const { subject, body } = sellerUpdateMessage(update, title, client.isUnnamed ? "" : client.name, sender);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(body);
      setOutcome("Email text copied.");
    } catch {
      setOutcome("Copying was blocked. Use the email draft instead.");
    }
  };
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <a href={mailDraft(client.email, subject, body)} className="ws-link inline-flex items-center min-h-[44px]" style={BODY}>Open an email draft</a>
        <TextAction className="min-h-[44px] text-[16px]" onClick={() => void copy()}>Copy the email text</TextAction>
        <span role="status" style={MUTED}>{outcome}</span>
      </div>
      <p style={MUTED}>
        It opens in your own mail program for you to check and send. The PDF is not attached.
        {client.email === "" && " No email address is saved for this client, so enter one there."}
        {body.length > LONG_MESSAGE && " It is long, and some mail programs cut a long draft off. Check the end, or copy the text."}
      </p>
    </div>
  );
}

export interface SellerUpdatePaperProps extends EmailDraftProps {
  report: PresentationDocument;
  /** Opened again from the record, without what was on that one paper only. */
  isEarlier: boolean;
  onClose: () => void;
}

export default function SellerUpdatePaper({ report, isEarlier, onClose, ...draft }: SellerUpdatePaperProps) {
  const { update, branding, listing } = draft;
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [isPrinting, setIsPrinting] = useState(false);
  const finishPrinting = useCallback(() => setIsPrinting(false), []);
  // It opens where the button that was pressed used to be.
  useEffect(() => { headingRef.current?.focus(); }, []);
  const missing = missingIdentity(branding, listing.agent);
  return (
    <section aria-labelledby="seller-update-open-title" className="no-print flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <h4 id="seller-update-open-title" ref={headingRef} tabIndex={-1} className="min-w-0 scroll-mt-24" style={{ ...TYPE.subTitle, color: COLORS.ink }}>Prepared on {dayText(update.on)}</h4>
        <div className="flex flex-wrap items-center gap-3">
          <PrimaryButton onClick={() => setIsPrinting(true)}>Print or save as PDF</PrimaryButton>
          <SecondaryButton size="md" onClick={onClose}>Close the update</SecondaryButton>
        </div>
      </div>
      {isEarlier && <p style={MUTED}>The figures are the ones it was prepared with. Offer amounts and net proceeds are not kept with an update, so they are not on it.</p>}
      {missing.length > 0 && <Notice tone="warning" title={`Your ${missing.join(" and ")} ${missing.length > 1 ? "are" : "is"} not on it`}>Add {missing.length > 1 ? "them" : "it"} in Settings to have {missing.length > 1 ? "them" : "it"} printed.</Notice>}
      <EmailDraft {...draft} />
      <PaperSheet report={report} />
      {isPrinting && <PresentationPrintLayer report={report} onDone={finishPrinting} />}
    </section>
  );
}
