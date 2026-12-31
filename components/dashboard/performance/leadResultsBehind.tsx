"use client";

/**
 * components/dashboard/performance/leadResultsBehind.tsx
 *
 * The leads one figure is made of, with what became of each. A lead and the
 * listing its appointment is on can be opened from here.
 */

import { useEffect, useRef } from "react";
import type { LeadResults, ResultLead } from "../../../lib/api/leads";
import type { Appointment } from "../../../lib/leadResults";
import { LEAD_STATUSES, durationText } from "../../../lib/leads";
import { Card, SecondaryButton } from "../cards";
import { dayText } from "../listings/listingText";
import { COLORS, TYPE } from "../theme";
import { DataTable, SourceNote, TextAction, type DataTableColumn } from "../ui";
import { leadsText } from "./leadResultsTable";

export interface BehindProps {
  title: string;
  /** What the figure counts, in one sentence. */
  description: string;
  leads: readonly ResultLead[];
  results: LeadResults;
  appointments: ReadonlyMap<string, Appointment>;
  today: string;
  /** Goes up with each figure that is opened, and brings the focus here. */
  request: number;
  /** Null where no other page can be opened. */
  onOpenLead: ((leadId: string) => void) | null;
  onOpenListing: ((listingId: string) => void) | null;
  onClose: () => void;
}

const nameText = (name: string | null): string => name || "A colleague";

/** "Casey (2 times), Robin" for turns that ran out. */
function missedText({ missed_by: missed }: ResultLead, names: ReadonlyMap<string, string | null>): string {
  const times = [...new Set(missed)].map((id) => {
    const count = missed.filter((one) => one === id).length;
    return `${nameText(names.get(id) ?? null)}${count > 1 ? ` (${count} times)` : ""}`;
  });
  return times.length === 0 ? "Nobody" : times.join(", ");
}

function answerText({ answered_at: at, answered_by: by, holder, status }: ResultLead): string {
  if (at !== null) return nameText(by?.name ?? null);
  return holder === null ? LEAD_STATUSES[status] : `Not answered yet. With ${nameText(holder.name)}`;
}

function timeText({ answered_at: at, response_seconds: seconds }: ResultLead): string {
  if (seconds !== null) return durationText(seconds);
  return at === null ? "Not answered yet" : "Not timed";
}

function AppointmentCell({ appointment, lead, today, onOpenListing }: { appointment: Appointment | undefined; lead: ResultLead; today: string; onOpenListing: BehindProps["onOpenListing"] }) {
  if (appointment === undefined) return <>None on record</>;
  if (appointment.kind === "meeting") return <>Meeting recorded {dayText(appointment.on)}</>;
  const text = `${appointment.on > today ? "Planned for" : "Listing appointment"} ${dayText(appointment.on)}`;
  if (onOpenListing === null) return <>{text}</>;
  return <button type="button" className="ws-link min-h-[44px] text-left" style={{ color: "inherit", font: "inherit" }} aria-label={`${text}. Open the listing of ${lead.name}`} onClick={() => onOpenListing(appointment.listingId)}>{text}</button>;
}

function columnsOf({ results, appointments, today, onOpenLead, onOpenListing }: BehindProps): DataTableColumn<ResultLead>[] {
  const names = new Map(results.agents.map(({ id, name }) => [id, name]));
  const text = (key: string, label: string, of: (lead: ResultLead) => string): DataTableColumn<ResultLead> => ({ key, label, minWidth: 130, color: COLORS.ink, cell: (lead) => <span className="min-w-0 break-words" style={TYPE.body}>{of(lead)}</span> });
  return [
    {
      key: "lead", label: "Lead", isRowHeader: true, minWidth: 160,
      cell: ({ id, name }) => (onOpenLead === null ? <span className="min-w-0 break-words" style={TYPE.body}>{name}</span> : <TextAction className="min-h-[44px] max-w-full break-words text-left text-[16px]" onClick={() => onOpenLead(id)}>{name}</TextAction>),
    },
    { ...text("received", "Received", ({ received_on: on }) => dayText(on)), sortValue: ({ created_at: at }) => at, sortFirstDirection: "descending" },
    text("answered", "Answered by", answerText),
    { ...text("time", "Response time", timeText), sortValue: ({ response_seconds: seconds }) => seconds },
    text("missed", "Not answered in time by", (lead) => missedText(lead, names)),
    { key: "appointment", label: "Appointment", minWidth: 170, color: COLORS.ink, cell: (lead) => <span className="min-w-0 break-words" style={TYPE.body}><AppointmentCell appointment={appointments.get(lead.id)} lead={lead} today={today} onOpenListing={onOpenListing} /></span> },
  ];
}

export default function LeadResultsBehind(props: BehindProps) {
  const { title, description, leads, results, request, onClose } = props;
  const titleRef = useRef<HTMLSpanElement>(null);
  // The button that opened it is further up the page.
  useEffect(() => {
    titleRef.current?.focus({ preventScroll: true });
    titleRef.current?.scrollIntoView({ block: "center" });
  }, [request]);
  const hasUntimed = leads.some(({ answered_at: at, response_seconds: seconds }) => at !== null && seconds === null);
  return (
    <Card
      headingLevel={3} title={<span ref={titleRef} tabIndex={-1} style={{ outline: "none" }}>{title}</span>}
      description={`${leadsText(leads.length)}. ${description}`} action={<SecondaryButton size="md" onClick={onClose}>Close</SecondaryButton>}
    >
      <div className="flex flex-col gap-4">
        {leads.length === 0
          ? <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>{results.is_cut ? "These leads are older than the ones this list can hold." : "No lead is behind this figure."}</p>
          : <DataTable key={title} caption={title} columns={columnsOf(props)} rows={leads} rowKey={({ id }) => id} mobile="stack" isLong />}
        {results.is_cut && <SourceNote>This list looks through the newest {leadsText(results.leads.length)} of the period. The figure above counts all {leadsText(results.total.received)}.</SourceNote>}
        {hasUntimed && <SourceNote>Not timed: somebody who never had the lead recorded the first contact.</SourceNote>}
      </div>
    </Card>
  );
}
