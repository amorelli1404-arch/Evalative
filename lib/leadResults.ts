/**
 * lib/leadResults.ts
 *
 * What became of the leads an agency received in a period: which of them are
 * behind a figure the service counted, and which led to an appointment. The
 * service knows the leads and the recorded meetings; the appointment days are
 * on the agency's listings, so the two come together here.
 *
 * Leads are those from the website form and the API. Nobody is ranked: people
 * and teams stand in the order of their names.
 */

import type { Lead, LeadResults, ResultFigures, ResultLead } from "./api/leads";
import { groupBy } from "./groupBy";
import type { Listing } from "./listings";
import { MIN_SAMPLE } from "./marketRecords";
import { median } from "./pricingStrategy";
import { isIn, type Period } from "./profit/periods";

/** Whose figure it is. `memberIds` is null for the whole agency. */
export interface Who {
  name: string;
  memberIds: readonly string[] | null;
}

export type LeadFigure = "received" | "answered" | "missed" | "time";

export const NO_FIGURES: ResultFigures = { received: 0, answered: 0, missed: 0, timed_answers: 0, median_seconds: null };

/** The middle value, once there are enough answers for one. */
export const typicalSeconds = ({ timed_answers: count, median_seconds: middle }: ResultFigures): number | null => (count < MIN_SAMPLE ? null : middle);

// ---------------------------------------------------------------------------
// The leads behind a figure
// ---------------------------------------------------------------------------

/** The leads one figure counts, as the service counted them. */
export function leadsBehind({ leads }: { leads: readonly ResultLead[] }, { memberIds }: Who, figure: LeadFigure): ResultLead[] {
  const isTheirs = (id: string | null | undefined): boolean => memberIds === null || (id != null && memberIds.includes(id));
  const isAnyTheirs = (ids: readonly string[]): boolean => memberIds === null || ids.some(isTheirs);
  if (figure === "received") return leads.filter(({ had_by: had }) => isAnyTheirs(had));
  if (figure === "missed") return leads.filter(({ missed_by: missed }) => missed.length > 0 && isAnyTheirs(missed));
  return leads.filter(({ answered_at: at, answered_by: by, response_seconds: seconds }) => at !== null && isTheirs(by?.id) && (figure === "answered" || seconds !== null));
}

// ---------------------------------------------------------------------------
// People and teams, beside the period before
// ---------------------------------------------------------------------------

export interface ResultRow {
  id: string;
  who: Who;
  /** Works at the agency no more. */
  hasLeft: boolean;
  now: ResultFigures;
  before: ResultFigures;
}

const hasFigures = ({ received, answered, missed }: ResultFigures): boolean => received + answered + missed > 0;
const byName = (a: ResultRow, b: ResultRow): number => a.who.name.localeCompare(b.who.name, "en-US", { sensitivity: "base" }) || a.id.localeCompare(b.id);

/** Everybody in one period or the other, once. Somebody who is not in one of them had nothing to do with its leads. */
function rowsOf<T extends ResultFigures & { id: string }>(now: readonly T[], before: readonly T[], describe: (one: T) => Pick<ResultRow, "who" | "hasLeft">): ResultRow[] {
  const known = new Set(now.map(({ id }) => id));
  return [...now, ...before.filter(({ id }) => !known.has(id))]
    .map((one) => ({ id: one.id, ...describe(one), now: now.find(({ id }) => id === one.id) ?? NO_FIGURES, before: before.find(({ id }) => id === one.id) ?? NO_FIGURES }))
    .filter((row) => hasFigures(row.now) || hasFigures(row.before))
    .sort(byName);
}

export const personRows = (now: LeadResults, before: LeadResults): ResultRow[] =>
  rowsOf(now.agents, before.agents, ({ id, name, has_left: hasLeft }) => ({ who: { name: name || "A colleague", memberIds: [id] }, hasLeft }));

export function teamRows(now: LeadResults, before: LeadResults): ResultRow[] {
  const people = [...now.agents, ...before.agents];
  return rowsOf(now.teams, before.teams, ({ id, name }) => ({ who: { name, memberIds: people.filter(({ team_id: teamId }) => teamId === id).map((person) => person.id) }, hasLeft: false }));
}

// ---------------------------------------------------------------------------
// From lead to appointment
// ---------------------------------------------------------------------------

/** A day on a listing, or a meeting that somebody recorded on the lead. */
export type Appointment = { kind: "listing"; on: string; listingId: string } | { kind: "meeting"; on: string };

export interface LeadAppointments {
  /** The leads that were looked at: all of the period, unless there were more than the service sends. */
  leads: readonly ResultLead[];
  /** By the id of the lead. A lead that is not in it has none on record. */
  found: ReadonlyMap<string, Appointment>;
  fromListing: number;
  fromMeeting: number;
}

/**
 * A lead led to an appointment when the listing made from it, or any listing
 * of its client, has an appointment on the day the lead came or later, or when
 * a meeting was recorded. An appointment from before the lead was not brought
 * by it. A lead counts once, however many there were.
 */
export function leadAppointments({ leads }: Pick<LeadResults, "leads">, listings: readonly Pick<Listing, "id" | "clientId" | "appointmentOn">[]): LeadAppointments {
  // Records are named on the server by their id, encoded (lib/agency/sharedKeys.ts).
  const withDay = listings.flatMap(({ id, clientId, appointmentOn: on }) => (on === null ? [] : [{ id, clientId, on }]));
  const byListing = groupBy(withDay, ({ id }) => [encodeURIComponent(id)]);
  const byClient = groupBy(withDay, ({ clientId }) => (clientId === null ? [] : [encodeURIComponent(clientId)]));
  const appointmentOf = (lead: ResultLead): Appointment | null => {
    const own = lead.listing_key === null ? [] : byListing.get(lead.listing_key) ?? [];
    const ofClient = lead.client_key === null ? [] : byClient.get(lead.client_key) ?? [];
    const [first] = [...own, ...ofClient].filter(({ on }) => on >= lead.received_on).sort((a, b) => a.on.localeCompare(b.on));
    if (first !== undefined) return { kind: "listing", on: first.on, listingId: first.id };
    return lead.met_on === null ? null : { kind: "meeting", on: lead.met_on };
  };
  const found = new Map(leads.flatMap((lead) => {
    const appointment = appointmentOf(lead);
    return appointment === null ? [] : [[lead.id, appointment] as const];
  }));
  const fromListing = [...found.values()].filter(({ kind }) => kind === "listing").length;
  return { leads, found, fromListing, fromMeeting: found.size - fromListing };
}

// ---------------------------------------------------------------------------
// The sample
// ---------------------------------------------------------------------------

const secondsBetween = (from: string, to: string): number => Math.round((Date.parse(to) - Date.parse(from)) / 1000);

function toResultLead(lead: Lead, dayOf: (iso: string) => string): ResultLead {
  const turn = lead.answered_at === null ? undefined : lead.held_by.filter(({ id }) => id === lead.answered_by?.id).pop();
  const met = lead.contacts.filter(({ kind }) => kind === "meeting").map(({ recorded_at: at }) => at).sort()[0];
  const { id, name, created_at, status, answered_at, holder, answered_by, client_key, listing_key } = lead;
  return {
    id, name, created_at, status, answered_at, holder, answered_by, client_key, listing_key,
    received_on: dayOf(created_at), met_on: met === undefined ? null : dayOf(met),
    response_seconds: turn === undefined || answered_at === null ? null : secondsBetween(turn.assigned_at, answered_at),
    had_by: [...new Set(lead.held_by.map((held) => held.id))], missed_by: lead.held_by.filter(({ outcome }) => outcome === "missed").map((held) => held.id),
  };
}

function figuresOf(results: Pick<LeadResults, "leads">, who: Who): ResultFigures {
  const times = leadsBehind(results, who, "time").flatMap(({ response_seconds: seconds }) => (seconds === null ? [] : [seconds]));
  const middle = median(times);
  return {
    received: leadsBehind(results, who, "received").length, answered: leadsBehind(results, who, "answered").length,
    missed: results.leads.flatMap(({ missed_by: missed }) => missed).filter((id) => who.memberIds === null || who.memberIds.includes(id)).length,
    timed_answers: times.length, median_seconds: middle === null ? null : Math.round(middle),
  };
}

/** The sample agency's answer, counted from its made-up leads (lib/sampleLeads.ts). Its office never closes. */
export function sampleLeadResults(leads: readonly Lead[], team: readonly { id: string; name: string }[], period: Pick<Period, "from" | "to">, dayOf: (iso: string) => string, timeZone: string): LeadResults {
  const received = leads.filter(({ status }) => status !== "spam").map((lead) => toResultLead(lead, dayOf)).filter(({ received_on: on }) => isIn(period, on))
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  const of = (memberIds: Who["memberIds"]): ResultFigures => figuresOf({ leads: received }, { name: "", memberIds });
  return {
    from: period.from, to: period.to, time_zone: timeZone, teams: [], total: of(null), leads: received, is_cut: false,
    agents: team.map(({ id, name }) => ({ id, name, team_id: null, has_left: false, ...of([id]) })),
  };
}
