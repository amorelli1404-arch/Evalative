"use client";

/**
 * components/dashboard/leads/LeadDetail.tsx
 *
 * One lead: how to reach the person, what they wrote, the first contact, the
 * way into the pipeline, and who has had it.
 */

import type { ReactNode, RefObject } from "react";
import type { Lead } from "../../../lib/api/leads";
import { dialNumber, mailLink } from "../../../lib/clients";
import { CONTACT_LABELS, REPLY_TEXT, canRecordContact, isUnanswered, memberName, momentText, outcomeText } from "../../../lib/leads";
import { Card, Notice, SecondaryButton } from "../cards";
import { LoadingState } from "../states";
import { COLORS, TYPE } from "../theme";
import { TextAction } from "../ui";
import AddToPipeline from "./AddToPipeline";
import LeadActions from "./LeadActions";
import { TakeButton, TimeLeftText } from "./LeadRow";
import RecordContact from "./RecordContact";
import type { LeadAccount, RunLeadChange } from "./useLeadDesk";
import { useLeadRecords, type LeadRecords } from "./useLeadRecords";

const BODY = { ...TYPE.body, color: COLORS.ink } as const;
const MUTED = { ...TYPE.body, color: COLORS.inkMuted } as const;
/** Where work is kept apart. The service only says that the client is not this person's, not whose they are. */
const CLIENT_ELSEWHERE = "The client for this lead is not in your list. A colleague may look after them. Ask your manager or an owner.";
const LISTING_ELSEWHERE = "There is a listing for this lead already, and it is not in your list. Ask your manager or an owner.";
const REACH = "ws-link inline-flex min-h-[44px] max-w-full items-center break-all";

function Reach({ lead }: { lead: Lead }) {
  const dial = lead.phone === null ? null : dialNumber(lead.phone);
  return (
    <div className="flex flex-wrap items-center gap-x-6" style={BODY}>
      {lead.phone && (dial ? <a href={`tel:${dial}`} className={REACH}>{lead.phone}</a> : <span>{lead.phone}</span>)}
      {lead.email && <a href={mailLink(lead.email)} className={REACH}>{lead.email}</a>}
    </div>
  );
}

function StatusLine({ lead, now, myId }: { lead: Lead; now: number; myId: string | null }) {
  if (lead.status === "spam") return <p style={MUTED}>Held as spam. {lead.spam_reason ?? ""}</p>;
  if (!isUnanswered(lead)) return <p style={MUTED}>Answered{lead.answered_by ? ` by ${memberName(lead.answered_by, myId).replace(/^You$/, "you")}` : ""}{lead.answered_at ? `, ${momentText(lead.answered_at)}` : ""}</p>;
  return (
    <p className="flex flex-wrap items-center gap-x-4" style={MUTED}>
      <span>{lead.holder === null ? "Nobody has this lead yet" : `With ${lead.is_yours ? "you" : memberName(lead.holder, myId)}`}</span>
      <TimeLeftText dueAt={lead.due_at} now={now} />
    </p>
  );
}

function Entry({ head, children }: { head: ReactNode; children?: ReactNode }) {
  return (
    <li className="py-3" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
      <p style={MUTED}>{head}</p>
      {children}
    </li>
  );
}

function Messages({ lead }: { lead: Lead }) {
  const messages = [...lead.messages].sort((a, b) => b.received_at.localeCompare(a.received_at));
  return (
    <Card headingLevel={3} titleId="lead-messages" title={messages.length > 1 ? `Messages (${messages.length})` : "Message"}>
      <ul>
        {messages.map((entry, index) => (
          <Entry key={`${entry.received_at}-${index}`} head={momentText(entry.received_at)}>
            <p className="mt-1 max-w-3xl whitespace-pre-wrap break-words" style={BODY}>{entry.message || "No message was written."}</p>
            {entry.property_address && <p className="mt-1 break-words" style={MUTED}>Property: {entry.property_address}</p>}
            {/* The address is what the sender's browser claimed, so it is shown and not linked. */}
            {entry.page_url && <p className="mt-1 break-all" style={MUTED}>Sent from: {entry.page_url}</p>}
          </Entry>
        ))}
      </ul>
      {lead.status !== "spam" && <p className="mt-2" style={MUTED}>{REPLY_TEXT[lead.reply_status]}</p>}
    </Card>
  );
}

function ClientLine({ records, onOpenClient }: { records: LeadRecords; onOpenClient: (clientId: string) => void }) {
  const { client, clientState } = records;
  if (client !== null) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <p style={BODY}>Client: {client.name}</p>
        <SecondaryButton size="md" onClick={() => onOpenClient(client.id)}>Open the client</SecondaryButton>
      </div>
    );
  }
  if (clientState === "checking") return <LoadingState label="Loading the client" lines={1} />;
  const text = { none: "No client was saved for this lead. You can add one under Clients.", gone: "The client for this lead has been deleted.", unknown: "The client could not be loaded. Open the lead again in a moment.", here: "" }[clientState];
  return <p style={MUTED}>{text}</p>;
}

function History({ lead, myId }: { lead: Lead; myId: string | null }) {
  const holdings = [...lead.held_by].sort((a, b) => a.assigned_at.localeCompare(b.assigned_at));
  return (
    <Card headingLevel={3} titleId="lead-history" title="History">
      {holdings.length === 0 && lead.contacts.length === 0 && <p style={MUTED}>Nobody has had this lead yet.</p>}
      <ul>
        {holdings.map((holding) => (
          <Entry key={`${holding.id}-${holding.assigned_at}`} head={momentText(holding.assigned_at)}>
            <p style={BODY}>{memberName(holding, myId)} got the lead{holding.ended_at !== null && outcomeText(holding.outcome) !== "" ? `: ${outcomeText(holding.outcome)}, ${momentText(holding.ended_at)}` : "."}</p>
          </Entry>
        ))}
        {lead.contacts.map((contact, index) => (
          <Entry key={`${contact.recorded_at}-${index}`} head={momentText(contact.recorded_at)}>
            <p style={BODY}>{CONTACT_LABELS[contact.kind].choice} recorded{contact.by ? ` by ${memberName(contact.by, myId).replace(/^You$/, "you")}` : ""}.</p>
            {contact.note && <p className="mt-1 max-w-3xl whitespace-pre-wrap break-words" style={MUTED}>{contact.note}</p>}
          </Entry>
        ))}
      </ul>
    </Card>
  );
}

interface ClientAndListingProps extends Pick<LeadDetailProps, "lead" | "run" | "onDone" | "onOpenClient" | "onOpenListing"> {
  records: LeadRecords;
}

/** A client or listing that is out of sight is said and not made again: it would be there twice. */
function ClientAndListing({ lead, records, run, onDone, onOpenClient, onOpenListing }: ClientAndListingProps) {
  const isClientElsewhere = lead.is_client_with_colleague === true;
  const isListingElsewhere = lead.is_listing_with_colleague === true;
  return (
    <div className="flex flex-col gap-5">
      {isClientElsewhere ? <p style={MUTED}>{CLIENT_ELSEWHERE}</p> : <ClientLine records={records} onOpenClient={onOpenClient} />}
      {isListingElsewhere && <p style={MUTED}>{LISTING_ELSEWHERE}</p>}
      {!isListingElsewhere && (!isClientElsewhere || lead.listing_key !== null) && <AddToPipeline lead={lead} records={records} run={run} onDone={onDone} onOpenListing={onOpenListing} />}
    </div>
  );
}

export interface LeadDetailProps {
  lead: Lead;
  now: number;
  account: LeadAccount;
  run: RunLeadChange;
  headingRef: RefObject<HTMLHeadingElement | null>;
  /** Opened from "Record first contact" in the list. */
  isRecording: boolean;
  isTaking: boolean;
  onTake: (lead: Lead) => void;
  onDone: (text: string) => void;
  onBack: () => void;
  onDeleted: (text: string) => void;
  onOpenClient: (clientId: string) => void;
  onOpenListing: (listingId: string) => void;
}

export default function LeadDetail({ lead, now, account, run, headingRef, isRecording, isTaking, onTake, onDone, onBack, onDeleted, onOpenClient, onOpenListing }: LeadDetailProps) {
  const records = useLeadRecords(lead);
  const canRecord = canRecordContact(lead, account.myId, account.isOwner);
  const isFirst = isUnanswered(lead);
  return (
    <>
      <header className="flex flex-col items-start gap-1">
        <TextAction className="no-print min-h-[44px]" onClick={onBack}>All leads</TextAction>
        <h2 ref={headingRef} tabIndex={-1} className="max-w-full break-words" style={{ ...TYPE.viewTitle, color: COLORS.ink }}>{lead.name}</h2>
        {lead.property_address && <p className="break-words" style={BODY}>{lead.property_address}</p>}
        <StatusLine lead={lead} now={now} myId={account.myId} />
        <Reach lead={lead} />
      </header>
      {lead.can_take && <Notice title="Nobody has this lead yet" actions={<TakeButton lead={lead} isBusy={isTaking} onTake={onTake} />}>Take it, and it is yours to answer.</Notice>}
      {canRecord && (
        <Card headingLevel={3} titleId="lead-contact" title={isFirst ? "Record first contact" : "Record another contact"}>
          <RecordContact lead={lead} run={run} isFocusedOnOpen={isRecording} onDone={onDone} />
        </Card>
      )}
      <Messages lead={lead} />
      {canRecord && (
        <Card headingLevel={3} titleId="lead-pipeline" title="Client and listing">
          {account.isApart && isFirst
            ? <p style={MUTED}>Record the first contact, then you can add this lead to your pipeline.</p>
            : <ClientAndListing lead={lead} records={records} run={run} onDone={onDone} onOpenClient={onOpenClient} onOpenListing={onOpenListing} />}
        </Card>
      )}
      <History lead={lead} myId={account.myId} />
      <LeadActions lead={lead} account={account} run={run} onDone={onDone} onDeleted={onDeleted} />
    </>
  );
}
