/**
 * lib/api/agency.ts
 *
 * The agency workspace on the server (routes/agency.py and
 * routes/agency_records.py): who works there, what its reports print, and
 * the records its people share. Roles and separation are enforced there;
 * nothing here decides who may do what.
 */

import { z } from "zod";
import { groupBy } from "../groupBy";
import type { PersonToInvite } from "../agency/inviteList";
import type { RecordData } from "../agency/merge";
import type { RecordKind, RecordName } from "../agency/sharedKeys";
import { deleteResource, request, type GetToken } from "./client";

const Contact = z.object({
  agency_name: z.string().nullish(),
  contact_name: z.string().nullish(),
  phone: z.string().nullish(),
  email: z.string().nullish(),
  website: z.string().nullish(),
  license_number: z.string().nullish(),
});

const AgencySchema = Contact.extend({
  id: z.string(),
  agency_name: z.string(),
  logo: z.string().nullish(),
  brand_color: z.string().nullish(),
});

const PersonSchema = z.object({
  id: z.string(),
  name: z.string().nullable(),
  email: z.string(),
  role: z.enum(["owner", "agent"]),
  joined_at: z.string(),
  is_you: z.boolean(),
  /** The one team they are in, if any. */
  team_id: z.string().nullish(),
  /** An agent who also sees and changes the work of their team, while the agency keeps work apart. */
  is_manager: z.boolean().default(false),
});

/** An open invitation. A service from before invitations were emailed sends only the first four. */
const InvitationSchema = z.object({
  id: z.string(),
  email: z.string(),
  created_at: z.string(),
  expires_at: z.string(),
  name: z.string().nullable().default(null),
  /** The team they start in. */
  team_id: z.string().nullable().default(null),
  /** Null when no email was asked for: email was off, or it is from before there was one. */
  email_status: z.enum(["waiting", "sent", "failed"]).nullable().default(null),
  email_sent_at: z.string().nullable().default(null),
  /** Why it failed. `too_many`: this address had several invitations lately, so nothing was sent. */
  email_problem: z.enum(["refused", "too_many", "no_answer"]).nullable().default(null),
  can_send_again: z.boolean().default(false),
});

/** The agency's subscription (core/agency_billing.py). Sent to an owner, and only where billing is switched on. */
const BillingSchema = z.object({
  state: z.enum(["none", "confirming", "active", "payment_failed", "ending", "ended"]),
  price_cents: z.number(),
  renews_on: z.string().nullish(),
  ends_on: z.string().nullish(),
  payment_failed_on: z.string().nullish(),
  can_subscribe: z.boolean(),
  can_manage: z.boolean(),
  is_test: z.boolean(),
});
const PaymentPageSchema = z.object({ url: z.string() });

const TeamSchema = z.object({ id: z.string(), name: z.string() });

/** What the agency's records take up, and how much they may. */
const RoomSchema = z.object({ records: z.number(), record_limit: z.number(), bytes: z.number(), byte_limit: z.number() });

export const AgencyStateSchema = z.object({
  agency: AgencySchema.nullable(),
  role: z.enum(["owner", "agent"]).nullable(),
  contact: Contact,
  team: z.array(PersonSchema),
  /** Its teams or offices, by name. */
  teams: z.array(TeamSchema).default([]),
  /** Agents see only their own clients and work, managers their team's, owners everything. */
  is_private: z.boolean().default(false),
  invitations: z.array(InvitationSchema),
  /** Whether this server emails invitations. Missing from one that knows neither the emails nor inviting many people at once. */
  sends_invitations: z.boolean().optional(),
  /** Also for somebody who works in an agency, who has to leave it before joining another. */
  invitations_for_you: z.array(z.object({ id: z.string(), agency_name: z.string() })),
  /** Null: as many people as they like. */
  seat_limit: z.number().nullable(),
  seats_used: z.number(),
  /** When an owner asked for the agency to be deleted. Nothing is deleted because of it. */
  deletion_requested_at: z.string().nullish(),
  billing: BillingSchema.nullish(),
  /** Sent to an owner only. A service from before this sends nothing. */
  room: RoomSchema.nullish(),
});

const RecordStateSchema = z.object({
  kind: z.string().transform((kind) => kind as RecordKind),
  key: z.string(),
  version: z.number(),
  created_at: z.string(),
  data: z.record(z.string(), z.unknown()).nullable(),
  /** The member who looks after it; null for nobody. A service from before this sends nothing. */
  assigned_to: z.string().nullish(),
});

const RecordPageSchema = z.object({
  records: z.array(RecordStateSchema),
  next_after: z.number(),
  has_more: z.boolean(),
  /** Which view of the agency these are from; the next request says it. A service from before there were views sends none. */
  view: z.string().default(""),
  /** What this person can see is no longer the same: everything read so far is to be let go, and read again. */
  restart: z.boolean().default(false),
});
/** What was removed in the last 30 days, newest first, with the content it had. */
const RemovedListSchema = z.object({
  records: z.array(
    z.object({
      kind: z.string().transform((kind) => kind as RecordKind),
      key: z.string(),
      data: z.record(z.string(), z.unknown()),
      removed_at: z.string(),
      removed_by: z.string().nullable(),
    }),
  ),
  /** There are more, which the answer had no room for. */
  has_more: z.boolean().default(false),
});
const SaveResultSchema = z.object({
  results: z.array(z.object({ version: z.number().nullish(), assigned_to: z.string().nullish(), current: RecordStateSchema.nullish(), refused: z.string().nullish() })),
});
/** `with_colleague`: left out, because a colleague looks after them or works on their home. */
const ImportResultSchema = z.object({ added: z.number(), already_there: z.number(), with_colleague: z.number().default(0) });
/** What a "home" is in the two below: one that was looked up, by its id. The others are records, by their key. */
const WORK_KINDS = ["client", "listing", "valuation", "task", "property", "home"] as const;
const PrivacyPlanSchema = z.object({
  is_private: z.boolean(),
  /** What has no client to go with, and who the server proposes for it. */
  work: z.array(z.object({
    kind: z.enum(WORK_KINDS),
    key: z.string(),
    /** A client's name, a home's address, a task's text. */
    title: z.string(),
    /** A member's id, or null when nobody fits: then only owners see it. */
    person_id: z.string().nullable(),
    /** Why: looks after it now, named on its open listings, answered its lead, added it, or nobody fits. */
    reason: z.enum(["now", "listing", "lead", "added", "nobody"]),
    /** The homes that this opens to its person, by id: a client's, and those of the client's listings and valuations. */
    homes: z.array(z.string()),
  })),
  /** The address of each of those homes, by id. */
  addresses: z.record(z.string(), z.string()),
});
/** `already_here` and `already_invited` were left exactly as they are. */
const InviteManySchema = z.object({ state: AgencyStateSchema, invited: z.number(), already_here: z.number(), already_invited: z.number() });
const HomeInUseSchema = z.object({ is_in_use: z.boolean() });
const MoveResultSchema = z.object({ moved: z.number() });
const HomesResultSchema = z.object({ homes: z.number(), reports: z.number() });

export type AgencyState = z.infer<typeof AgencyStateSchema>;
export type AgencyPerson = z.infer<typeof PersonSchema>;
export type AgencyTeam = z.infer<typeof TeamSchema>;
export type AgencyRoom = z.infer<typeof RoomSchema>;
/** Before work is kept apart: whose everything will be. */
export type PrivacyPlan = z.infer<typeof PrivacyPlanSchema>;
export type PlannedWork = PrivacyPlan["work"][number];
export type WorkKind = PlannedWork["kind"];
export interface WorkItem {
  kind: WorkKind;
  key: string;
}
export type AgencyInvitation = z.infer<typeof InvitationSchema>;
export type InviteManyResult = z.infer<typeof InviteManySchema>;
export type AgencyBilling = z.infer<typeof BillingSchema>;
export type RecordState = z.infer<typeof RecordStateSchema>;
export type RecordPage = z.infer<typeof RecordPageSchema>;
/** A removed record as the server lists it. */
export type RemovedListState = z.infer<typeof RemovedListSchema>;
export type RemovedRecordState = RemovedListState["records"][number];

/** Null empties a field; a field left out stays as it is. */
export type AgencyChange = Partial<Record<"agency_name" | "phone" | "email" | "website" | "license_number" | "logo" | "brand_color", string | null>>;
export type PersonChange = Partial<Record<"contact_name" | "phone" | "email" | "license_number", string | null>>;

export interface RecordChange extends RecordName {
  data: RecordData | null;
  base_version: number | null;
}
export interface NewRecord extends RecordName {
  data: RecordData;
}

/** The host refuses a request over 4.5 MB: more choices than this go by person and kind, which takes a third of the room. An API from before there were groups takes no more than this either. */
const MOST_ONE_BY_ONE = 25_000;
type WorkChoice = WorkItem & { person_id: string | null };
const inGroups = (choices: readonly WorkChoice[]) =>
  Array.from(groupBy(choices, ({ kind, person_id: personId }) => [`${kind} ${personId}`]).values())
    .map((same) => ({ kind: same[0].kind, person_id: same[0].person_id, keys: same.map(({ key }) => key) }));

const send = (method: string, body?: unknown): RequestInit => ({ method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });

export function agencyApi(getToken: GetToken) {
  const change = (path: string, method: string, body?: unknown): Promise<AgencyState> => request<AgencyState>(getToken, path, AgencyStateSchema, send(method, body));
  const one = encodeURIComponent;
  return {
    read: () => request<AgencyState>(getToken, "/agency", AgencyStateSchema),
    create: (details: AgencyChange) => change("/agency", "POST", details),
    update: (details: AgencyChange) => change("/agency", "PATCH", details),
    updateMe: (details: PersonChange) => change("/agency/me", "PATCH", details),
    /** Owners only, like the next three. */
    invite: (email: string, teamId: string | null = null) => change("/agency/invitations", "POST", { email, ...(teamId !== null && { team_id: teamId }) }),
    /** Up to 500 at once: all of them are saved, or none. `team` is a team's name, and with `addTeams` one that is new is added. */
    inviteMany: (agencyId: string, people: readonly PersonToInvite[], addTeams: boolean): Promise<InviteManyResult> =>
      request<InviteManyResult>(getToken, "/agency/invitations/many", InviteManySchema, send("POST", { agency_id: agencyId, people, add_teams: addTeams })),
    /** Emails one open invitation again. */
    sendInvitationAgain: (invitationId: string) => change(`/agency/invitations/${one(invitationId)}/send`, "POST"),
    withdraw: (invitationId: string) => change(`/agency/invitations/${one(invitationId)}`, "DELETE"),
    accept: (invitationId: string) => change(`/agency/invitations/${one(invitationId)}/accept`, "POST"),
    /**
     * An owner removes somebody, or an agent leaves. Their work goes to `giveTo`. Left out, it goes
     * to their team's manager or else an owner while work is kept apart, and otherwise to nobody.
     */
    removePerson: (personId: string, giveTo?: string) => change(`/agency/members/${one(personId)}${giveTo === undefined ? "" : `?give_to=${one(giveTo)}`}`, "DELETE"),
    /** Owners only. The agency's only owner stays one. */
    setRole: (personId: string, role: AgencyPerson["role"]) => change(`/agency/members/${one(personId)}`, "PATCH", { role }),
    /** Owners only. Null takes them out of their team, and out of managing it. */
    setTeam: (personId: string, teamId: string | null) => change(`/agency/members/${one(personId)}`, "PATCH", { team_id: teamId }),
    /** Owners only, for somebody in a team. */
    setManager: (personId: string, isManager: boolean) => change(`/agency/members/${one(personId)}`, "PATCH", { is_manager: isManager }),
    // Teams: owners only. Deleting one leaves its people without a team.
    addTeam: (name: string) => change("/agency/teams", "POST", { name }),
    renameTeam: (teamId: string, name: string) => change(`/agency/teams/${one(teamId)}`, "PATCH", { name }),
    deleteTeam: (teamId: string) => change(`/agency/teams/${one(teamId)}`, "DELETE"),
    /** Owners only. Changes nothing. */
    readPrivacyPlan: (agencyId: string): Promise<PrivacyPlan> => request<PrivacyPlan>(getToken, `/agency/privacy?agency_id=${one(agencyId)}`, PrivacyPlanSchema),
    /** Owners only. `people` is what differs from the plan or was confirmed; the rest follows the server's proposal. */
    keepWorkApart: (agencyId: string, people: readonly WorkChoice[]) => change("/agency/privacy", "POST", { agency_id: agencyId, ...(people.length > MOST_ONE_BY_ONE ? { groups: inGroups(people) } : { people }) }),
    /** Owners only. Everybody sees everything again; whose work it is stays. */
    shareAllWork: (agencyId: string) => change(`/agency/privacy?agency_id=${one(agencyId)}`, "DELETE"),
    /** Whether a colleague already works on the home at this address. Never says who. False while everybody sees everything. */
    isHomeInUse: (agencyId: string, address: string) => request(getToken, "/agency/work/home-in-use", HomeInUseSchema, send("POST", { agency_id: agencyId, address })),
    // The agency on screen is named only so that a page left open is refused once the person works elsewhere.
    listRecords: (agencyId: string, after: number, view: string): Promise<RecordPage> => request<RecordPage>(getToken, `/agency/records?after=${after}&agency_id=${one(agencyId)}&view=${one(view)}`, RecordPageSchema),
    saveRecords: (agencyId: string, changes: readonly RecordChange[]) => request(getToken, "/agency/records", SaveResultSchema, send("POST", { changes, agency_id: agencyId })),
    /** Bringing one back is saving it again, with saveRecords and no base version. */
    listRemoved: (agencyId: string, kind: RecordKind): Promise<RemovedListState> => request(getToken, `/agency/records/removed?kind=${one(kind)}&agency_id=${one(agencyId)}`, RemovedListSchema),
    /** Deletes a removed record for good. There is no undo: ask first. */
    deleteRemoved: (agencyId: string, kind: RecordKind, key: string) => deleteResource(getToken, `/agency/records/removed?kind=${one(kind)}&key=${one(key)}&agency_id=${one(agencyId)}`),
    importRecords: (agencyId: string, records: readonly NewRecord[]) => request(getToken, "/agency/import", ImportResultSchema, send("POST", { records, agency_id: agencyId })),
    /** Gives work to one member, with all that goes along. All of it or none. */
    moveWork: (agencyId: string, personId: string, items: readonly WorkItem[]) => request(getToken, "/agency/work/move", MoveResultSchema, send("POST", { agency_id: agencyId, to: personId, items })),
    /** Shares the homes this account looked up, and its saved reports. */
    importHomes: () => request(getToken, "/agency/import/homes", HomesResultSchema, send("POST")),
    /** Records the owner's request. Nothing is deleted by it. */
    requestDeletion: (agencyId: string) => change(`/agency/deletion-request?agency_id=${one(agencyId)}`, "POST"),
    withdrawDeletion: (agencyId: string) => change(`/agency/deletion-request?agency_id=${one(agencyId)}`, "DELETE"),
    // Both answer with the address of a page of Stripe's, which is where a card is typed in.
    startCheckout: (agencyId: string) => request(getToken, `/agency/billing/checkout?agency_id=${one(agencyId)}`, PaymentPageSchema, send("POST")),
    openBilling: (agencyId: string) => request(getToken, `/agency/billing/portal?agency_id=${one(agencyId)}`, PaymentPageSchema, send("POST")),
  };
}

export type AgencyApi = ReturnType<typeof agencyApi>;
