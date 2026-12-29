"use client";

/**
 * components/dashboard/leads/LeadRow.tsx
 *
 * One lead in a list: who it is, how long there is left, and the one thing to
 * do about it, a press away.
 */

import type { ReactNode } from "react";
import type { Lead } from "../../../lib/api/leads";
import { timeLeft } from "../../../lib/leads";
import { SecondaryButton } from "../cards";
import { COLORS, TYPE } from "../theme";
import { TextAction } from "../ui";

export const leadButtonId = (leadId: string): string => `lead-${leadId}`;

/** What the timer says. Never by color alone. */
export function TimeLeftText({ dueAt, now }: { dueAt: string | null; now: number }) {
  const left = timeLeft(dueAt, now);
  if (left === null) return null;
  return <span className="tabular-nums" style={{ ...TYPE.body, fontWeight: left.isUrgent ? 600 : 400, color: left.isUrgent ? COLORS.ochre : COLORS.ink }}>{left.text}</span>;
}

/** The name opens the lead. */
export function LeadName({ lead, onOpen }: { lead: Lead; onOpen: (leadId: string) => void }) {
  return (
    <span id={leadButtonId(lead.id)} tabIndex={-1} className="block min-w-0">
      <TextAction className="min-h-[44px] max-w-full break-words text-left text-[16px]" onClick={() => onOpen(lead.id)}>{lead.name}</TextAction>
      {lead.property_address && <span className="block break-words" style={{ ...TYPE.body, color: COLORS.inkMuted }}>{lead.property_address}</span>}
    </span>
  );
}

export function TakeButton({ lead, isBusy, onTake }: { lead: Lead; isBusy: boolean; onTake: (lead: Lead) => void }) {
  return <SecondaryButton size="md" isBusy={isBusy} ariaLabel={`Take this lead: ${lead.name}`} onClick={() => onTake(lead)}>{isBusy ? "Taking…" : "Take this lead"}</SecondaryButton>;
}

export function RecordButton({ lead, onRecord }: { lead: Lead; onRecord: (leadId: string) => void }) {
  return <SecondaryButton size="md" ariaLabel={`Record first contact with ${lead.name}`} onClick={() => onRecord(lead.id)}>Record first contact</SecondaryButton>;
}

interface LeadRowProps {
  lead: Lead;
  onOpen: (leadId: string) => void;
  /** The time left, or what became of it. */
  children: ReactNode;
  action?: ReactNode;
}

export default function LeadRow({ lead, onOpen, children, action }: LeadRowProps) {
  return (
    <li className="grid items-center gap-x-6 gap-y-2 py-3 md:grid-cols-[minmax(0,1fr)_220px_210px]" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
      <LeadName lead={lead} onOpen={onOpen} />
      <div className="min-w-0 break-words" style={{ ...TYPE.body, color: COLORS.inkMuted }}>{children}</div>
      {action && <div className="md:justify-self-end">{action}</div>}
    </li>
  );
}
