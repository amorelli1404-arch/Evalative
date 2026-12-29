/**
 * lib/leads.ts
 *
 * The words and the order of the leads on the screen, and what a lead's
 * address is made into in the pipeline. Who has a lead and for how long is
 * decided by the service (lib/api/leads.ts); nothing here changes one.
 */

import { splitAddress } from "./addressLine";
import type { ContactKind, Lead, LeadMemberName } from "./api/leads";
import type { Client } from "./clients";
import { MAX_LOCATION_LENGTH, MAX_NAME_LENGTH } from "./localPortfolio";
import type { PropertyRecord } from "./propertyRecords";
import { isSameHome } from "./sameHome";

const MS_PER_MINUTE = 60_000;
const SECONDS_PER_MINUTE = 60;
const MINUTES_PER_HOUR = 60;

/** How a contact is chosen, and how it reads once it is recorded. */
export const CONTACT_LABELS: Record<ContactKind, { choice: string; done: string }> = {
  call: { choice: "Call", done: "Called" },
  email: { choice: "Email", done: "Emailed" },
  meeting: { choice: "Meeting", done: "Met" },
};

/** Why a lead left the person who had it. Empty for a reason this page does not know. */
const OUTCOMES: Readonly<Record<string, string | undefined>> = {
  answered: "answered",
  missed: "did not answer in time",
  moved: "passed on",
  left: "left the agency",
};
export const outcomeText = (outcome: string | null): string => (outcome === null ? "" : OUTCOMES[outcome] ?? "");

export const REPLY_TEXT: Record<Lead["reply_status"], string> = {
  none: "No automatic reply was sent.",
  waiting: "The automatic reply is on its way.",
  sent: "The automatic reply was sent.",
  failed: "The automatic reply could not be sent.",
};

/** What the service calls the state of a lead, for a table that is read away from this page. */
export const LEAD_STATUSES: Record<Lead["status"], string> = {
  waiting: "Waiting for an answer",
  with_owner: "Waiting for anyone",
  answered: "Answered",
  spam: "Held as spam",
  closed: "Closed",
};
export const LEAD_SOURCES: Record<Lead["source"], string> = { form: "Website form", api: "Another system" };

export const isUnanswered = ({ status }: Pick<Lead, "status">): boolean => status === "waiting" || status === "with_owner";

export function memberName(member: LeadMemberName, myId: string | null): string {
  return member.id !== "" && member.id === myId ? "You" : member.name || "A colleague";
}

/** "12 min", "1 h 5 min" or "26 h": time counted in office hours, so never in days. */
export function durationText(seconds: number): string {
  const minutes = Math.floor(Math.max(0, seconds) / SECONDS_PER_MINUTE);
  if (minutes < 1) return "Under 1 min";
  const hours = Math.floor(minutes / MINUTES_PER_HOUR);
  const rest = minutes % MINUTES_PER_HOUR;
  return [hours > 0 ? `${hours} h` : "", rest > 0 ? `${rest} min` : ""].filter(Boolean).join(" ");
}

/** "Dec 28, 9:15 AM" on the reader's own clock, with the year once it is another one. */
export function momentText(iso: string, nowMs: number = Date.now()): string {
  const at = new Date(iso);
  if (Number.isNaN(at.getTime())) return "Time not recorded";
  const isThisYear = at.getFullYear() === new Date(nowMs).getFullYear();
  return at.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", ...(isThisYear ? {} : { year: "numeric" }) });
}

export interface TimeLeft {
  text: string;
  isUrgent: boolean;
}

/** Fewer minutes than this and the time left is marked. */
const URGENT_MINUTES = 5;

/**
 * What is left until the lead is passed on; null while no timer runs. `nowMs`
 * is the service's clock. Past an hour the moment itself is named: the timer
 * rests outside office hours, so a count of hours would promise too much.
 */
export function timeLeft(dueAt: string | null, nowMs: number): TimeLeft | null {
  const due = dueAt === null ? Number.NaN : Date.parse(dueAt);
  if (dueAt === null || Number.isNaN(due)) return null;
  if (due <= nowMs) return { text: "Time is up", isUrgent: true };
  const minutes = Math.ceil((due - nowMs) / MS_PER_MINUTE);
  if (minutes >= MINUTES_PER_HOUR) return { text: `Answer by ${momentText(dueAt, nowMs)}`, isUrgent: false };
  return { text: `${minutes} min left`, isUrgent: minutes <= URGENT_MINUTES };
}

const dueTime = ({ due_at: dueAt }: Lead): number => (dueAt === null ? Number.NEGATIVE_INFINITY : Date.parse(dueAt));

/** What needs somebody first: a lead nobody has, then the one that is passed on soonest, then the older one. */
export function byUrgency(leads: readonly Lead[]): Lead[] {
  return [...leads].sort((a, b) => (dueTime(a) === dueTime(b) ? 0 : dueTime(a) - dueTime(b)) || a.created_at.localeCompare(b.created_at));
}

export interface AgentLeads {
  yours: Lead[];
  /** Nobody has them: the first to take one gets it. */
  forAnyone: Lead[];
  /** The agent had them, and somebody else does now. */
  passedOn: Lead[];
}

export function agentLeads(leads: readonly Lead[]): AgentLeads {
  const open = byUrgency(leads.filter(isUnanswered));
  return {
    yours: open.filter((lead) => lead.is_yours),
    forAnyone: open.filter((lead) => !lead.is_yours && lead.can_take),
    passedOn: open.filter((lead) => !lead.is_yours && !lead.can_take),
  };
}

/** Everybody who had it and has it no more, in order, with why. */
export const heldBefore = (lead: Pick<Lead, "held_by">): Lead["held_by"] =>
  lead.held_by.filter((holding) => holding.ended_at !== null).sort((a, b) => a.assigned_at.localeCompare(b.assigned_at));

/** The service decides; this only leaves out what it would refuse. */
export function canRecordContact(lead: Pick<Lead, "status" | "is_yours" | "held_by">, myId: string | null, isOwner: boolean): boolean {
  if (lead.status === "spam" || lead.status === "closed") return false;
  return isOwner || lead.is_yours || lead.held_by.some(({ id }) => id === myId);
}

// ---------------------------------------------------------------------------
// Into the pipeline
// ---------------------------------------------------------------------------

/** The client a lead belongs to; null when there is none on the list. */
export const clientOfLead = (clients: readonly Client[], clientKey: string | null): Client | null =>
  clientKey === null ? null : clients.find(({ id }) => encodeURIComponent(id) === clientKey) ?? null;

/** The address somebody typed, as a property is written: the street, and the rest beside it. */
export interface LeadHome {
  title: string;
  locality: string;
}

export function homeOfAddress(address: string, zip: string | null = null): LeadHome {
  const line = address.replace(/\s+/g, " ").trim();
  const { street, city, state, zip: typedZip } = splitAddress(line).parts;
  if (street === "") return { title: line, locality: zip ?? "" };
  return { title: street, locality: [city, [state, typedZip || (zip ?? "")].filter(Boolean).join(" ")].filter(Boolean).join(", ") };
}

/** The saved properties this address can be. Listed for the agent rather than guessed between. */
export const propertiesAt = (records: readonly PropertyRecord[], home: LeadHome): PropertyRecord[] =>
  home.title === "" ? [] : records.filter((record) => isSameHome(record, home));

/** What a new property is saved as. Two saved properties cannot share a name, so a second "12 Oak St" carries its town. */
export function newPropertyOf(records: readonly Pick<PropertyRecord, "title">[], { title, locality }: LeadHome): { name: string; location: string } {
  const isTaken = records.some((record) => record.title.toLowerCase() === title.toLowerCase());
  return { name: (isTaken && locality !== "" ? `${title}, ${locality}` : title).slice(0, MAX_NAME_LENGTH), location: locality.slice(0, MAX_LOCATION_LENGTH) };
}
