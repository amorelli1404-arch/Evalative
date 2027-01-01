/**
 * lib/api/leads.ts
 *
 * The leads of the agency the signed-in person works in, and how they are
 * handed out (routes/leads.py). Who may see and do what is decided there: an
 * agent is sent only the leads that are theirs or open to anyone, and only
 * their own row of the people in the settings. A backend that does not have
 * these routes yet answers 404, and the dashboard then shows nothing about them.
 *
 * Every call names the agency on screen, so that a page left open is refused
 * once the person works elsewhere.
 */

import { z } from "zod";
import { deleteResource, request, type GetToken } from "./client";

const LEADS_PATH = "/agency/leads";
const SETTINGS_PATH = `${LEADS_PATH}/settings`;

const MemberNameSchema = z.object({ id: z.string(), name: z.string().nullable() });
export type LeadMemberName = z.infer<typeof MemberNameSchema>;

export const CONTACT_KINDS = ["call", "email", "meeting"] as const;
export type ContactKind = (typeof CONTACT_KINDS)[number];

const LeadSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  property_address: z.string().nullable(),
  zip: z.string().nullable(),
  source: z.enum(["form", "api"]),
  status: z.enum(["waiting", "with_owner", "answered", "spam", "closed"]),
  created_at: z.string(),
  /** When it is passed on unless somebody answers. Null while nobody's timer runs. */
  due_at: z.string().nullable(),
  /** Office seconds since it arrived. Null once answered. */
  waiting_seconds: z.number().nullable(),
  holder: MemberNameSchema.nullable(),
  held_by: z.array(MemberNameSchema.extend({ assigned_at: z.string(), ended_at: z.string().nullable(), outcome: z.string().nullable() })),
  messages: z.array(z.object({ received_at: z.string(), message: z.string().nullable(), property_address: z.string().nullable(), page_url: z.string().nullable() })),
  contacts: z.array(z.object({
    kind: z.enum(CONTACT_KINDS),
    note: z.string().nullable(),
    recorded_at: z.string(),
    /** Who recorded it; the name alone, or with its id. Null once that person has left. */
    by: z.union([MemberNameSchema, z.string().transform((name) => ({ id: "", name }))]).nullable(),
  })),
  answered_at: z.string().nullable(),
  answered_how: z.enum(CONTACT_KINDS).nullable(),
  answered_by: MemberNameSchema.nullable(),
  /** The record key of the client it belongs to: encodeURIComponent(client.id). */
  client_key: z.string().nullable(),
  /** The record key of the listing made from it. */
  listing_key: z.string().nullable(),
  /** It has a client or a listing that this person does not see, so its key is left out. */
  is_client_with_colleague: z.boolean().optional(),
  is_listing_with_colleague: z.boolean().optional(),
  /** Whether the automatic reply went out. It never counts as an answer. */
  reply_status: z.enum(["none", "waiting", "sent", "failed"]),
  /** Sent to owners only. */
  spam_reason: z.string().nullish(),
  is_yours: z.boolean(),
  can_take: z.boolean(),
  can_assign: z.boolean(),
  version: z.number(),
});
export type Lead = z.output<typeof LeadSchema>;

const LeadListSchema = z.object({
  leads: z.array(LeadSchema),
  unanswered_count: z.number(),
  is_on: z.boolean(),
  /** The server's clock: time left is measured from it, not from the reader's own. */
  now: z.string(),
  /** Changes when anything the person would be sent for this question does. A service from before this sends neither field. */
  version: z.string().nullish(),
  /** Nothing changed since the version that was named, so `leads` is empty and the list on the screen stays. */
  is_same: z.boolean().nullish(),
});
export type LeadList = z.output<typeof LeadListSchema>;
export type LeadListStatus = "open" | "answered" | "spam" | "all";

const ResponseTimesSchema = z.object({
  answered: z.number(),
  missed: z.number(),
  median_seconds: z.number().nullable(),
  /** The open leads that are with them now. A service from before this sends nothing here, no team and no totals. */
  waiting: z.number().nullish(),
});
const LeadSummarySchema = z.object({
  days: z.number(),
  agents: z.array(ResponseTimesSchema.extend({ id: z.string(), name: z.string().nullable(), team_id: z.string().nullish() })),
  /** For an owner; a manager gets none. By the team each person is in now. */
  teams: z.array(ResponseTimesSchema.extend({ id: z.string(), name: z.string() })).optional(),
  /** Everybody in `agents` together. */
  total: ResponseTimesSchema.nullish(),
});
export type ResponseTimes = z.infer<typeof ResponseTimesSchema>;
export type LeadSummary = z.infer<typeof LeadSummarySchema>;

/** Counted over the leads that arrived in a period, whenever they were answered. */
const ResultFiguresSchema = z.object({
  /** For a person the leads they had, for a team those that somebody in it had, and in all every lead. */
  received: z.number(),
  answered: z.number(),
  /** Turns that ran out: one lead can count more than once. */
  missed: z.number(),
  /** The answers the middle value rests on. An answer by somebody who never had the lead has no time. */
  timed_answers: z.number(),
  median_seconds: z.number().nullable(),
});
export type ResultFigures = z.infer<typeof ResultFiguresSchema>;

const ResultLeadSchema = z.object({
  id: z.string(),
  name: z.string(),
  created_at: z.string(),
  /** The day it arrived and the day of the first recorded meeting, in the agency's time zone. */
  received_on: z.string(),
  met_on: z.string().nullable(),
  status: LeadSchema.shape.status,
  answered_at: z.string().nullable(),
  response_seconds: z.number().nullable(),
  holder: MemberNameSchema.nullable(),
  answered_by: MemberNameSchema.nullable(),
  client_key: z.string().nullable(),
  listing_key: z.string().nullable(),
  had_by: z.array(z.string()),
  /** Once for each time somebody did not answer in time. */
  missed_by: z.array(z.string()),
});
export type ResultLead = z.infer<typeof ResultLeadSchema>;

const LeadResultsSchema = z.object({
  from: z.string(),
  to: z.string(),
  time_zone: z.string(),
  agents: z.array(ResultFiguresSchema.extend({ id: z.string(), name: z.string().nullable(), team_id: z.string().nullable(), has_left: z.boolean() })),
  /** By the team each person is in now. */
  teams: z.array(ResultFiguresSchema.extend({ id: z.string(), name: z.string() })),
  total: ResultFiguresSchema,
  /** The newest first. The service sends a limited number, and `is_cut` says that there are more. */
  leads: z.array(ResultLeadSchema),
  is_cut: z.boolean(),
});
export type LeadResults = z.infer<typeof LeadResultsSchema>;

/** One day's office hours, "09:00" to "17:00" in the agency's time zone. Null means closed. */
const OfficeDaySchema = z.object({ opens: z.string(), closes: z.string() }).nullable();
export type OfficeDay = z.infer<typeof OfficeDaySchema>;

const LeadMemberSchema = MemberNameSchema.extend({
  role: z.enum(["owner", "agent"]),
  takes_leads: z.boolean(),
  /** Away through that day, in the agency's time zone. */
  away_until: z.string().nullable(),
  lead_zips: z.array(z.string()),
});
export type LeadMember = z.infer<typeof LeadMemberSchema>;

const LeadSettingsSchema = z.object({
  is_on: z.boolean(),
  /** The public address of the form. Owners only, like the key fields. */
  form_id: z.string().nullish().transform((id) => id ?? null),
  api_key_hint: z.string().nullish().transform((hint) => hint ?? null),
  api_key_made_at: z.string().nullish().transform((madeAt) => madeAt ?? null),
  rule: z.enum(["rotation", "area", "listing_agent"]),
  answer_minutes: z.number(),
  time_zone: z.string(),
  /** Seven days, Monday first. */
  office_hours: z.array(OfficeDaySchema).length(7),
  after_hours: z.enum(["wait", "run", "owner"]),
  reply_subject: z.string(),
  reply_body: z.string(),
  reply_approved_at: z.string().nullable(),
  /** The agency is new and not approved at Evalative yet: our standard text goes out instead of its own. */
  own_reply_waits: z.boolean().optional(),
  /** Whether the service can send email at all. */
  email_available: z.boolean(),
  members: z.array(LeadMemberSchema),
});
export type LeadSettings = z.output<typeof LeadSettingsSchema>;
export type LeadRule = LeadSettings["rule"];
export type AfterHours = LeadSettings["after_hours"];

/** Any of these; a field left out stays as it is. Changing the reply's text takes its approval back unless it is approved again. */
export type LeadSettingsChange = Partial<Pick<LeadSettings, "is_on" | "rule" | "answer_minutes" | "time_zone" | "office_hours" | "after_hours" | "reply_subject" | "reply_body">> & { approve_reply?: boolean };
export type LeadMemberChange = Partial<Pick<LeadMember, "takes_leads" | "away_until" | "lead_zips">>;

const NewLeadKeySchema = z.object({ api_key: z.string(), settings: LeadSettingsSchema });
/** The key is sent this once and never again. */
export type NewLeadKey = z.output<typeof NewLeadKeySchema>;

const one = encodeURIComponent;
const send = (method: "POST" | "PATCH" | "DELETE", body?: unknown): RequestInit => ({ method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
const inAgency = (path: string, agencyId: string): string => `${path}${path.includes("?") ? "&" : "?"}agency_id=${one(agencyId)}`;

function changeLead(getToken: GetToken, agencyId: string, leadId: string, action: string, body?: unknown): Promise<Lead> {
  return request<Lead>(getToken, inAgency(`${LEADS_PATH}/${one(leadId)}/${action}`, agencyId), LeadSchema, send("POST", body));
}

function settingsRequest(getToken: GetToken, path: string, agencyId: string, init?: RequestInit): Promise<LeadSettings> {
  return request<LeadSettings>(getToken, inAgency(path, agencyId), LeadSettingsSchema, init);
}

type LeadPlace = Pick<Lead, "id" | "created_at">;
const NOT_EVERY_LEAD = "Your leads could not all be read, so there is no file. Try again later.";

/**
 * The service sends a limited number at once. For "all", `after` is the last
 * lead of the page before. `knownVersion` is of an answer to this same
 * question: the service then sends no leads when nothing has changed.
 */
export function getLeads(getToken: GetToken, agencyId: string, status: LeadListStatus = "open", after: LeadPlace | null = null, knownVersion: string | null = null): Promise<LeadList> {
  const place = after === null ? "" : `&after_at=${one(after.created_at)}&after_id=${one(after.id)}`;
  const known = knownVersion === null ? "" : `&known_version=${one(knownVersion)}`;
  return request<LeadList>(getToken, inAgency(`${LEADS_PATH}?status=${status}${place}${known}`, agencyId), LeadListSchema);
}

/** The leads as the service listed them, and how far its clock is ahead of the reader's. */
export type TimedLeadList = LeadList & { clockAheadMs: number };

/** Lists from before the person changed something themselves. What comes after one of these is asked for whole. */
const fromBeforeAChange = new WeakSet<object>();
export const askWholeAfter = (list: object): void => { fromBeforeAChange.add(list); };

/** How long a lead has waited is counted by the service, in office hours, and is no change of its own. It may be this far behind. */
const LONGEST_WAIT_BEHIND_MS = 15 * 60_000;
const isWaitBehind = ({ leads, now, clockAheadMs }: TimedLeadList): boolean =>
  leads.some((lead) => lead.waiting_seconds !== null) && Date.now() - (Date.parse(now) - clockAheadMs) >= LONGEST_WAIT_BEHIND_MS;

/** `shown` is the list on the screen for this same question. It is answered itself, the same object, when nothing has changed. */
export async function readTimedLeads(getToken: GetToken, agencyId: string, status: LeadListStatus, shown: TimedLeadList | undefined): Promise<TimedLeadList> {
  const version = shown === undefined || fromBeforeAChange.has(shown) || isWaitBehind(shown) ? null : shown.version ?? null;
  const list = await getLeads(getToken, agencyId, status, null, version);
  if (shown !== undefined && version !== null && list.is_same === true) return shown;
  return { ...list, clockAheadMs: Date.parse(list.now) - Date.now() };
}

/**
 * Every lead there is, the newest first, page after page until an empty one.
 * A service that sends the same page again would never end, and what it has
 * beyond that page would be missing, so that is an error.
 */
export async function everyLead(readPage: (after: LeadPlace | null) => Promise<Pick<LeadList, "leads">>): Promise<Lead[]> {
  let found: readonly Lead[] = [];
  for (;;) {
    const { leads } = await readPage(found[found.length - 1] ?? null);
    if (leads.length === 0) return [...found];
    const known = new Set(found.map(({ id }) => id));
    if (leads.some(({ id }) => known.has(id))) throw new Error(NOT_EVERY_LEAD);
    found = [...found, ...leads];
  }
}

/** The first one recorded is what answers the lead and stops its timer. */
export function recordLeadContact(getToken: GetToken, agencyId: string, leadId: string, kind: ContactKind, note?: string): Promise<Lead> {
  return changeLead(getToken, agencyId, leadId, "contact", { kind, ...(note ? { note } : {}) });
}

/** For a lead that waits for anyone. The first person wins; the other is told who took it. */
export const takeLead = (getToken: GetToken, agencyId: string, leadId: string): Promise<Lead> => changeLead(getToken, agencyId, leadId, "take");

/** Owners only. */
export const assignLead = (getToken: GetToken, agencyId: string, leadId: string, memberId: string): Promise<Lead> => changeLead(getToken, agencyId, leadId, "assign", { member_id: memberId });

/** Remembers which listing was made from the lead, so that it is not made twice. */
export const linkLeadListing = (getToken: GetToken, agencyId: string, leadId: string, listingKey: string): Promise<Lead> => changeLead(getToken, agencyId, leadId, "listing", { listing_key: listingKey });

/** An owner's or the holder's. Ends the timer. */
export const markLeadSpam = (getToken: GetToken, agencyId: string, leadId: string): Promise<Lead> => changeLead(getToken, agencyId, leadId, "spam");

/** Owners only. It is handed out as if it had just arrived. */
export const markLeadNotSpam = (getToken: GetToken, agencyId: string, leadId: string): Promise<Lead> => changeLead(getToken, agencyId, leadId, "not-spam");

/** Owners only, and for good: ask first. */
export const deleteLead = (getToken: GetToken, agencyId: string, leadId: string): Promise<void> => deleteResource(getToken, inAgency(`${LEADS_PATH}/${one(leadId)}`, agencyId));

/** Every change the pages make to a lead. */
export interface LeadChanges {
  contact: (leadId: string, kind: ContactKind, note: string) => Promise<Lead>;
  take: (leadId: string) => Promise<Lead>;
  assign: (leadId: string, memberId: string) => Promise<Lead>;
  linkListing: (leadId: string, listingKey: string) => Promise<Lead>;
  markSpam: (leadId: string) => Promise<Lead>;
  markNotSpam: (leadId: string) => Promise<Lead>;
  remove: (leadId: string) => Promise<void>;
}

/** Those changes at the service, for one agency. The sample has its own, which send nothing (lib/api/sampleAnswers.ts). */
export const leadChanges = (getToken: GetToken, agencyId: string): LeadChanges => ({
  contact: (leadId, kind, note) => recordLeadContact(getToken, agencyId, leadId, kind, note),
  take: (leadId) => takeLead(getToken, agencyId, leadId),
  assign: (leadId, memberId) => assignLead(getToken, agencyId, leadId, memberId),
  linkListing: (leadId, listingKey) => linkLeadListing(getToken, agencyId, leadId, listingKey),
  markSpam: (leadId) => markLeadSpam(getToken, agencyId, leadId),
  markNotSpam: (leadId) => markLeadNotSpam(getToken, agencyId, leadId),
  remove: (leadId) => deleteLead(getToken, agencyId, leadId),
});

/** Owners only. */
export function getLeadSummary(getToken: GetToken, agencyId: string): Promise<LeadSummary> {
  return request(getToken, inAgency(`${LEADS_PATH}/summary`, agencyId), LeadSummarySchema);
}

/** Owners only. The leads that arrived from one day to another, both included, in the agency's time zone. A service from before this has no such address. */
export function getLeadResults(getToken: GetToken, agencyId: string, { from, to }: { from: string; to: string }): Promise<LeadResults> {
  return request(getToken, inAgency(`${LEADS_PATH}/results?from=${one(from)}&to=${one(to)}`, agencyId), LeadResultsSchema);
}

export const getLeadSettings = (getToken: GetToken, agencyId: string): Promise<LeadSettings> => settingsRequest(getToken, SETTINGS_PATH, agencyId);

/** Owners only. Resolves with all of the settings as they are now. */
export const updateLeadSettings = (getToken: GetToken, agencyId: string, change: LeadSettingsChange): Promise<LeadSettings> => settingsRequest(getToken, SETTINGS_PATH, agencyId, send("PATCH", change));

/** One's own row, or any row for an owner. A lead the person already has stays with them. */
export const updateLeadMember = (getToken: GetToken, agencyId: string, memberId: string, change: LeadMemberChange): Promise<LeadSettings> => settingsRequest(getToken, `${LEADS_PATH}/members/${one(memberId)}`, agencyId, send("PATCH", change));

/** Owners only. A key made before this one stops working at once. */
export function createLeadKey(getToken: GetToken, agencyId: string): Promise<NewLeadKey> {
  return request<NewLeadKey>(getToken, inAgency(`${SETTINGS_PATH}/key`, agencyId), NewLeadKeySchema, send("POST"));
}

/** Owners only. Whatever used the key can no longer send leads. */
export const deleteLeadKey = (getToken: GetToken, agencyId: string): Promise<LeadSettings> => settingsRequest(getToken, `${SETTINGS_PATH}/key`, agencyId, send("DELETE"));
