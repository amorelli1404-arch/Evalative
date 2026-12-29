"use client";

/**
 * components/dashboard/opportunities/ReminderDetail.tsx
 *
 * Why to contact a past client now, each reason with its evidence and date,
 * and a message to start from. The agent changes it and sends it from their
 * own mail program; nothing is sent from here.
 */

import { useUser } from "@clerk/nextjs";
import { useEffect, useRef, useState } from "react";
import { dialNumber, mailDraft } from "../../../lib/clients";
import { REASON_LABELS, type Reminder } from "../../../lib/pastClients";
import { draftMessage } from "../../../lib/pastClientMessage";
import { useAgencyAccount } from "../agency/AgencyAccountProvider";
import { useAgencyIdentity } from "../agency/useAgencyIdentity";
import { SecondaryButton } from "../cards";
import ReturnedNote from "../clients/ReturnedNote";
import { dayText } from "../listings/listingText";
import { TextField } from "../personal/fields";
import { Area } from "../personal/leads/controls";
import { COLORS, TYPE } from "../theme";
import { TextAction } from "../ui";
import { draftKey, useDraftShelf, useKeptDraft } from "../useKeptDraft";

const BODY = { ...TYPE.body, color: COLORS.ink } as const;
const MUTED = { ...TYPE.body, color: COLORS.inkMuted } as const;
const START_AGAIN = "Start again";
const MAX_SUBJECT = 150;
/** Mail programs cut a longer one off when it is handed to them. */
const MAX_BODY = 1200;

function Message({ reminder }: { reminder: Reminder }) {
  const { user } = useUser();
  const { branding } = useAgencyIdentity();
  const { state } = useAgencyAccount();
  const sender = [user?.fullName || branding?.contact_name, branding?.agency_name || state?.agency?.agency_name].filter(Boolean).join("\n");
  const { opened, draft, setDraft, isReturned, forget } = useKeptDraft(draftKey("message", reminder.clientId), () => {
    const { subject, body } = draftMessage(reminder, sender);
    return { subject: subject.slice(0, MAX_SUBJECT), body: body.slice(0, MAX_BODY) };
  });
  const [outcome, setOutcome] = useState("");
  const isChanged = draft.subject !== opened.subject || draft.body !== opened.body;
  const startAgain = () => {
    setDraft(opened);
    forget();
    setOutcome("The message is as it was at first.");
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(draft.body);
      setOutcome("Message copied.");
    } catch {
      setOutcome("Copying was blocked. Select the text instead.");
    }
  };
  return (
    <div className="mt-3 flex min-w-0 flex-col gap-4">
      <ReturnedNote isShown={isReturned} cancelLabel={START_AGAIN} />
      <TextField label="Subject" value={draft.subject} onChange={(subject) => setDraft((now) => ({ ...now, subject }))} maxLength={MAX_SUBJECT} />
      <Area label={`Message to ${reminder.clientName}`} hint="A start for you to change. It is not sent from here." value={draft.body} rows={11} maxLength={MAX_BODY} onChange={(body) => setDraft((now) => ({ ...now, body }))} />
      <div className="flex flex-wrap items-center gap-3">
        <SecondaryButton size="md" onClick={() => void copy()}>Copy the message</SecondaryButton>
        {reminder.email !== "" && <a href={mailDraft(reminder.email, draft.subject, draft.body)} className="ws-link inline-flex items-center min-h-[44px]" style={BODY}>Open in your email</a>}
        {isChanged && <TextAction className="min-h-[44px]" onClick={startAgain}>{START_AGAIN}</TextAction>}
        <span role="status" style={MUTED}>{outcome}</span>
      </div>
    </div>
  );
}

interface ReminderDetailProps {
  reminder: Reminder;
  nextStep: string;
  /** Called when a message is open, also one that was kept from before. */
  onOpen: () => void;
  /** Whether a colleague works on the home was not asked yet. The number waits for the answer. */
  isPhoneHeld: boolean;
}

/** The number, or a button that asks first. It then takes the button's place, and the keyboard with it. */
function Phone({ reminder, isHeld, onAsk }: { reminder: Reminder; isHeld: boolean; onAsk: () => void }) {
  const line = useRef<HTMLParagraphElement>(null);
  const [isAsked, setIsAsked] = useState(false);
  useEffect(() => { if (isAsked && !isHeld) line.current?.focus(); }, [isAsked, isHeld]);
  if (reminder.phone === "") return null;
  if (isHeld) return <TextAction className="min-h-[44px]" onClick={() => { setIsAsked(true); onAsk(); }}>Show the phone number<span className="sr-only"> of {reminder.clientName}</span></TextAction>;
  const dial = dialNumber(reminder.phone);
  return <p ref={line} tabIndex={-1} className="mt-1" style={BODY}>Phone: {dial ? <a href={`tel:${dial}`} className="ws-link">{reminder.phone}</a> : reminder.phone}</p>;
}

export default function ReminderDetail({ reminder, nextStep, onOpen, isPhoneHeld }: ReminderDetailProps) {
  const shelf = useDraftShelf();
  const [isWriting, setIsWriting] = useState(() => shelf.find(draftKey("message", reminder.clientId)) !== null);
  const homes = new Set(reminder.reasons.map(({ home }) => home));
  // eslint-disable-next-line react-hooks/exhaustive-deps -- once each time it opens
  useEffect(() => { if (isWriting) onOpen(); }, [isWriting]);
  return (
    <>
      <ul className="mt-2 flex flex-col gap-2">
        {reminder.reasons.map(({ kind, home, evidence, source, asOf, key }) => (
          <li key={`${home}-${key}`} className="min-w-0 break-words" style={BODY}>
            <span style={{ fontWeight: 600 }}>{REASON_LABELS[kind]}{homes.size > 1 ? `, ${home}` : ""}.</span> {evidence}
            <span className="block" style={MUTED}>Source: {source || "not named"}, {dayText(asOf)}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2" style={BODY}><span style={{ fontWeight: 600 }}>Next step:</span> {nextStep}</p>
      <Phone reminder={reminder} isHeld={isPhoneHeld} onAsk={onOpen} />
      <div className="mt-3">
        <SecondaryButton size="md" ariaExpanded={isWriting} onClick={() => setIsWriting((is) => !is)}>{isWriting ? "Hide the message" : "Write a message"}<span className="sr-only"> to {reminder.clientName}</span></SecondaryButton>
        {isWriting && <Message reminder={reminder} />}
      </div>
    </>
  );
}
