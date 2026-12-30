"use client";

/** components/dashboard/listings/ActivityRows.tsx: the inquiries, showings and offers of a listing, the newest first, each with its own way to change or remove it. */

import { Fragment, useRef, useState } from "react";
import { missingClient } from "../../../lib/agency/workScope";
import { ACTIVITY_KINDS, OFFER_STATUSES, sortActivity, type BuyerActivity } from "../../../lib/buyerActivity";
import type { Client } from "../../../lib/clients";
import { useWorkScope } from "../agency/useWorkScope";
import { COLORS, TYPE } from "../theme";
import { TextAction, formatCurrency, useShowMore } from "../ui";
import { dayText } from "./listingText";

const BODY = { ...TYPE.body, color: COLORS.ink } as const;
const MUTED = { ...TYPE.body, color: COLORS.inkMuted } as const;

interface ActivityRowsProps {
  activity: readonly BuyerActivity[];
  clients: readonly Client[];
  today: string;
  /** A form is open above, and opening another would drop what is typed there. */
  isLocked: boolean;
  onEdit: (entry: BuyerActivity) => void;
  onRemove: (entry: BuyerActivity) => void;
}

/** What is known of an offer in one line. */
function offerText({ kind, amount, status = "open", answerBy }: BuyerActivity, today: string): string {
  if (kind !== "offer") return "";
  const answer = status !== "open" || answerBy === undefined ? "" : answerBy < today ? `, was to be answered by ${dayText(answerBy)}` : `, answer by ${dayText(answerBy)}`;
  return `${amount === undefined ? "Amount not entered" : formatCurrency(amount)}, ${OFFER_STATUSES[status].toLowerCase()}${answer}`;
}

function Row({ entry, buyer, today, isLocked, onEdit, onRemove }: { entry: BuyerActivity; buyer: string } & Pick<ActivityRowsProps, "today" | "isLocked" | "onEdit" | "onRemove">) {
  const [isAsking, setIsAsking] = useState(false);
  const buttonsRef = useRef<HTMLDivElement>(null);
  /** The last button is the safe one: "Keep it" when it asks, "Remove" when it does not any more. The keys below make them new buttons, so a second press on Remove is no answer. */
  const ask = (isOpen: boolean) => {
    setIsAsking(isOpen);
    window.requestAnimationFrame(() => buttonsRef.current?.querySelector<HTMLElement>("button:last-of-type")?.focus());
  };
  const about = `${ACTIVITY_KINDS[entry.kind].toLowerCase()} of ${dayText(entry.on)}`;
  const offer = offerText(entry, today);
  return (
    <li className="flex flex-wrap items-start justify-between gap-x-6 gap-y-1 py-3" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
      <div className="min-w-0 max-w-2xl">
        <p className="break-words" style={{ ...BODY, fontWeight: 600 }}>{ACTIVITY_KINDS[entry.kind]}, {dayText(entry.on)}</p>
        {offer !== "" && <p className="tabular-nums" style={BODY}>{offer}</p>}
        {buyer !== "" && <p className="break-words" style={MUTED}>{buyer}</p>}
        {entry.note !== "" && <p className="break-words" style={MUTED}>{entry.note}</p>}
      </div>
      {!isLocked && <div ref={buttonsRef} className="flex flex-wrap items-center gap-x-4">
        {isAsking ? (
          <Fragment key="question">
            <span role="alert" style={BODY}>Remove this {ACTIVITY_KINDS[entry.kind].toLowerCase()}?</span>
            <TextAction className="min-h-[44px] text-[16px]" onClick={() => onRemove(entry)}>Yes, remove it</TextAction>
            <TextAction className="min-h-[44px] text-[16px]" onClick={() => ask(false)}>Keep it</TextAction>
          </Fragment>
        ) : (
          <Fragment key="actions">
            <TextAction className="min-h-[44px] text-[16px]" onClick={() => onEdit(entry)}>Change<span className="sr-only"> the {about}</span></TextAction>
            <TextAction className="min-h-[44px] text-[16px]" onClick={() => ask(true)}>Remove<span className="sr-only"> the {about}</span></TextAction>
          </Fragment>
        )}
      </div>}
    </li>
  );
}

export default function ActivityRows({ activity, clients, today, isLocked, onEdit, onRemove }: ActivityRowsProps) {
  const scope = useWorkScope();
  const { shown, more } = useShowMore(sortActivity(activity));
  const buyerOf = ({ clientId, leadId }: BuyerActivity): string => {
    if (clientId !== undefined) return `Buyer: ${clients.find(({ id }) => id === clientId)?.name ?? missingClient(scope)}`;
    return leadId === undefined ? "" : "From a website lead";
  };
  if (activity.length === 0) return null;
  // Names, notes and offers are for the agency only: a printed listing page has the counts.
  return (
    <div className="no-print">
      <ul>{shown.map((entry) => <Row key={entry.id} entry={entry} buyer={buyerOf(entry)} today={today} isLocked={isLocked} onEdit={onEdit} onRemove={onRemove} />)}</ul>
      {more}
    </div>
  );
}
