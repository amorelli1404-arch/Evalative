/**
 * lib/sampleLeads.ts
 *
 * The made-up leads of the sample agency (lib/sampleAgency.ts), in the very
 * shape the service sends them, and what each change makes of one. Nobody
 * here exists: the email addresses end in example.com and the phone numbers
 * are 555-01xx. They change for the visit only and are never stored or sent.
 *
 * Times are counted back from the start of the visit, so somebody always has
 * a few minutes left to answer.
 */

import type { ContactKind, Lead, LeadListStatus, LeadSummary, ResponseTimes } from "./api/leads";
import { isUnanswered } from "./leads";
import { ALEX, CASEY, ROBIN, SAMPLE_TEAM, type SampleMember } from "./sampleTeam";

const MINUTE_MS = 60_000;
const DAY_MINUTES = 24 * 60;
/** How long somebody in the sample has to answer. */
const ANSWER_MINUTES = 30;
const SUMMARY_DAYS = 30;
const PAGE = "https://example.com/contact";

type Holding = Lead["held_by"][number];

const minutesFrom = (now: Date, minutes: number): string => new Date(now.getTime() + minutes * MINUTE_MS).toISOString();

interface Person {
  key: number;
  name: string;
  address: string | null;
  message: string;
  /** Minutes since they wrote. */
  ago: number;
}

/** Written a moment ago, with nobody on it yet. */
function newLead(now: Date, { key, name, address, message, ago }: Person): Lead {
  const at = minutesFrom(now, -ago);
  return {
    id: `sample-lead-${key}`, name, email: `lead${key}@example.com`, phone: `(555) 555-01${10 + key}`, property_address: address, zip: null, source: "form", status: "waiting",
    created_at: at, due_at: null, waiting_seconds: ago * 60, holder: null, held_by: [], messages: [{ received_at: at, message, property_address: address, page_url: PAGE }], contacts: [],
    answered_at: null, answered_how: null, answered_by: null, client_key: null, listing_key: null, reply_status: "sent", spam_reason: null, is_yours: false, can_take: false, can_assign: true, version: 1,
  };
}

/** With somebody, who has `left` minutes to answer. `missed` had it before, for the whole time each. */
function heldLead(now: Date, person: Person, holder: SampleMember, left: number, missed: readonly SampleMember[] = []): Lead {
  const from = (index: number): string => minutesFrom(now, -person.ago + index * ANSWER_MINUTES);
  return {
    ...newLead(now, person), holder, is_yours: holder.id === ALEX.id, due_at: minutesFrom(now, left),
    held_by: [
      ...missed.map((member, index): Holding => ({ ...member, assigned_at: from(index), ended_at: from(index + 1), outcome: "missed" })),
      { ...holder, assigned_at: from(missed.length), ended_at: null, outcome: null },
    ],
  };
}

/** Everybody had it and nobody answered, so it waits for the first owner to take it. */
function unheldLead(now: Date, person: Person, missed: readonly SampleMember[]): Lead {
  const { held_by: held } = heldLead(now, person, ALEX, 0, missed);
  return { ...newLead(now, person), status: "with_owner", can_take: true, held_by: held.filter(({ outcome }) => outcome === "missed") };
}

/** Who wrote, days ago, who answered after how many minutes and how, and the sample client and listing it became. */
type Answered = readonly [name: string, address: string | null, daysAgo: number, by: SampleMember, minutes: number, how: ContactKind, links?: Partial<Pick<Lead, "email" | "phone" | "client_key" | "listing_key">>];
const ANSWERED: readonly Answered[] = [
  ["Avery Stone", "37 Example Court, Sampleton", 2, CASEY, 9, "call"],
  ["Drew Fielding", null, 5, ALEX, 6, "email"],
  ["Sidney Park", "88 Model Drive, Sampleton", 9, CASEY, 14, "call"],
  ["Rowan Hale", null, 12, ROBIN, 21, "call"],
  ["Blake Osborne", "14 Example Hill, Exampleville", 17, CASEY, 11, "meeting"],
  ["Marcus Bell", null, 23, ALEX, 4, "call", { email: "client3@example.com", phone: "(555) 555-0103", client_key: "sample-client-3" }],
  ["Elena Ruiz", "210 Demo Avenue, Sampleton", 24, ALEX, 12, "email", { email: "client4@example.com", phone: "(555) 555-0104", client_key: "sample-client-4", listing_key: "sample-listing-4" }],
];
const FIRST_ANSWERED_KEY = 21;

function answeredLead(now: Date, [name, address, daysAgo, by, minutes, how, links = {}]: Answered, index: number): Lead {
  const ago = daysAgo * DAY_MINUTES;
  const message = address === null ? "I am looking for a home in Sampleton. Could somebody call me?" : "What could my home sell for?";
  const at = minutesFrom(now, minutes - ago);
  const lead = heldLead(now, { key: FIRST_ANSWERED_KEY + index, name, address, message, ago }, by, 0);
  return {
    ...lead, ...links, status: "answered", due_at: null, waiting_seconds: null, answered_at: at, answered_how: how, answered_by: by, contacts: [{ kind: how, note: null, recorded_at: at, by }],
    held_by: lead.held_by.map((holding) => ({ ...holding, ended_at: at, outcome: "answered" })),
  };
}

/** The sample agency's leads as they stand at the start of a visit. */
export function sampleLeads(now: Date): Lead[] {
  return [
    unheldLead(now, { key: 1, name: "Morgan Tate", address: "7 Fictional Way, Sampleton", message: "We want to sell this spring. What is our home worth?", ago: 74 }, [CASEY, ROBIN]),
    heldLead(now, { key: 2, name: "Devon Shaw", address: null, message: "Is 42 Example Court still for sale? We would like to see it this week.", ago: 21 }, CASEY, 9),
    heldLead(now, { key: 3, name: "Harper Lin", address: "120 Mockingbird Close, Sampleton", message: "Please call me about selling my mother's house.", ago: 38 }, ALEX, 22, [ROBIN]),
    heldLead(now, { key: 4, name: "Quinn Abbott", address: null, message: "I am moving to Sampleton in the summer and need three bedrooms.", ago: 3 }, ROBIN, 27),
    ...ANSWERED.map((answered, index) => answeredLead(now, answered, index)),
    { ...newLead(now, { key: 40, name: "Best Offers", address: null, message: "Get 10,000 visitors for your website today.", ago: 3 * DAY_MINUTES }), status: "spam", waiting_seconds: null, reply_status: "none", spam_reason: "The message looks automated." },
  ];
}

/** The ones a list of the service would hold. */
export function leadsIn(leads: readonly Lead[], status: LeadListStatus): Lead[] {
  if (status === "open") return leads.filter(isUnanswered);
  return leads.filter((lead) => (status === "all" ? lead.status !== "spam" : lead.status === status));
}

const secondsBetween = (from: string, to: string): number => Math.round((Date.parse(to) - Date.parse(from)) / 1000);

function middleOf(values: readonly number[]): number | null {
  const sorted = [...values].sort((a, b) => a - b);
  const half = Math.floor(sorted.length / 2);
  if (sorted.length === 0) return null;
  return sorted.length % 2 === 1 ? sorted[half] : Math.round((sorted[half - 1] + sorted[half]) / 2);
}

/** Counted from the leads themselves, so the page agrees with itself. The sample's office never closes. */
export function sampleLeadSummary(leads: readonly Lead[]): LeadSummary {
  const holdings = leads.flatMap(({ held_by: held }) => held);
  const waiting = leads.filter(({ status }) => status === "waiting");
  const timesOf = (memberIds: readonly string[]): ResponseTimes => {
    const own = holdings.filter(({ id }) => memberIds.includes(id));
    const times = own.flatMap(({ assigned_at: from, ended_at: to, outcome }) => (outcome === "answered" && to !== null ? [secondsBetween(from, to)] : []));
    return { answered: times.length, missed: own.filter(({ outcome }) => outcome === "missed").length, median_seconds: middleOf(times), waiting: waiting.filter(({ holder }) => holder !== null && memberIds.includes(holder.id)).length };
  };
  return { days: SUMMARY_DAYS, agents: SAMPLE_TEAM.map((member) => ({ ...member, ...timesOf([member.id]) })), total: timesOf(SAMPLE_TEAM.map(({ id }) => id)) };
}

// ---------------------------------------------------------------------------
// What a change makes of a lead
// ---------------------------------------------------------------------------

const ended = (lead: Lead, outcome: string | null, at: string): Holding[] => lead.held_by.map((holding) => (holding.ended_at === null ? { ...holding, ended_at: at, outcome } : holding));

/** Somebody has it from now on, with the whole time to answer unless it is answered already. */
export function givenTo(lead: Lead, member: SampleMember, now: Date): Lead {
  const at = now.toISOString();
  const isAnswered = lead.status === "answered";
  return {
    ...lead, status: isAnswered ? "answered" : "waiting", holder: member, is_yours: member.id === ALEX.id, can_take: false, spam_reason: null, version: lead.version + 1,
    due_at: isAnswered ? null : minutesFrom(now, ANSWER_MINUTES), waiting_seconds: isAnswered ? null : secondsBetween(lead.created_at, at),
    held_by: [...ended(lead, "moved", at), { ...member, assigned_at: at, ended_at: isAnswered ? at : null, outcome: null }],
  };
}

/** The first contact answers the lead and stops its timer. */
export function contacted(lead: Lead, kind: ContactKind, note: string, now: Date): Lead {
  const at = now.toISOString();
  const after: Lead = { ...lead, contacts: [...lead.contacts, { kind, note: note === "" ? null : note, recorded_at: at, by: ALEX }], version: lead.version + 1 };
  if (!isUnanswered(lead)) return after;
  return { ...after, status: "answered", due_at: null, waiting_seconds: null, can_take: false, answered_at: at, answered_how: kind, answered_by: ALEX, held_by: ended(lead, lead.is_yours ? "answered" : "moved", at) };
}

export const heldAsSpam = (lead: Lead, now: Date): Lead => ({
  ...lead, status: "spam", spam_reason: "You marked it as spam.", holder: null, is_yours: false, can_take: false, due_at: null, waiting_seconds: null, version: lead.version + 1, held_by: ended(lead, null, now.toISOString()),
});

/** Handed out as if it had just arrived. */
export const notSpam = (lead: Lead, now: Date): Lead => givenTo({ ...lead, status: "waiting" }, CASEY, now);
