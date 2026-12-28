"use client";

/** components/dashboard/clients/PastDeals.tsx: what a client bought with the agency, and whether and when to contact them (lib/pastClients.ts). */

import { useRef } from "react";
import type { Client } from "../../../lib/clients";
import type { PastDeal } from "../../../lib/pastDeals";
import { dayText } from "../listings/listingText";
import { Tick } from "../personal/leads/controls";
import { COLORS, TYPE } from "../theme";
import { TextAction } from "../ui";

const MUTED = { ...TYPE.body, color: COLORS.inkMuted } as const;
const BODY = { ...TYPE.body, color: COLORS.ink } as const;

export interface PastDealsProps {
  onAllowContact: (isAllowed: boolean) => void;
  /** Null takes the day away again. */
  onContacted: (day: string | null) => void;
  onRemoveDeal: (deal: PastDeal) => void;
  /** The section goes away with the last one. */
  onEmptied: () => void;
  today: string;
}

export function ContactWishes({ client, today, onAllowContact, onContacted }: { client: Client } & Omit<PastDealsProps, "onRemoveDeal" | "onEmptied">) {
  const { contactedOn } = client;
  const textRef = useRef<HTMLSpanElement>(null);
  /** The button that was pressed goes away with it. */
  const mark = (day: string | null) => {
    onContacted(day);
    textRef.current?.focus();
  };
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
      <Tick label="Do not contact" isOn={client.doNotContact === true} onChange={(isOn) => onAllowContact(!isOn)} />
      {client.doNotContact === true ? <span style={MUTED}>No reminders are shown about them.</span> : (
        <span className="flex flex-wrap items-center gap-x-4" style={MUTED}>
          <span ref={textRef} tabIndex={-1}>{contactedOn === undefined ? "No contact marked yet." : `Last contacted ${dayText(contactedOn)}.`}</span>
          {contactedOn !== today && <TextAction className="min-h-[44px]" onClick={() => mark(today)}>Mark as contacted today</TextAction>}
          {contactedOn !== undefined && <TextAction className="min-h-[44px]" onClick={() => mark(null)}>Clear this date</TextAction>}
        </span>
      )}
    </div>
  );
}

export default function PastDeals({ client, onRemoveDeal, onEmptied }: { client: Client } & Pick<PastDealsProps, "onRemoveDeal" | "onEmptied">) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const deals = [...(client.pastDeals ?? [])].sort((a, b) => b.closedOn.localeCompare(a.closedOn));
  if (deals.length === 0) return null;
  return (
    <section aria-labelledby="past-deals-title">
      <h4 ref={headingRef} tabIndex={-1} id="past-deals-title" className="mb-2" style={{ ...TYPE.subTitle, color: COLORS.ink }}>Past deals</h4>
      <ul>
        {deals.map((deal) => (
          <li key={deal.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-2" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
            <div className="min-w-0">
              <p className="break-words" style={{ ...BODY, fontWeight: 600 }}>{[deal.address, deal.locality].filter(Boolean).join(", ")}</p>
              <p style={MUTED}>Bought, closed {dayText(deal.closedOn)}{deal.agent === "" ? "" : `, with ${deal.agent}`}</p>
            </div>
            <TextAction className="no-print min-h-[44px]" onClick={() => { onRemoveDeal(deal); if (deals.length === 1) onEmptied(); else headingRef.current?.focus(); }}>Remove<span className="sr-only">: {deal.address}</span></TextAction>
          </li>
        ))}
      </ul>
    </section>
  );
}
