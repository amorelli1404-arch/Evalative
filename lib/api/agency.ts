/**
 * lib/api/agency.ts
 *
 * The agency workspace on the server (routes/agency.py and
 * routes/agency_records.py): who works there, what its reports print, and
 * the records its people share. Roles and separation are enforced there;
 * nothing here decides who may do what.
 */

import { z } from "zod";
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
});

const InvitationSchema = z.object({ id: z.string(), email: z.string(), created_at: z.string(), expires_at: z.string() });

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

export const AgencyStateSchema = z.object({
  agency: AgencySchema.nullable(),
  role: z.enum(["owner", "agent"]).nullable(),
  contact: Contact,
  team: z.array(PersonSchema),
  invitations: z.array(InvitationSchema),
  invitations_for_you: z.array(z.object({ id: z.string(), agency_name: z.string() })),
  /** Null: as many people as they like. */
  seat_limit: z.number().nullable(),
  seats_used: z.number(),
  /** When an owner asked for the agency to be deleted. Nothing is deleted because of it. */
  deletion_requested_at: z.string().nullish(),
  billing: BillingSchema.nullish(),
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
const MoveResultSchema = z.object({ moved: z.number() });
const HomesResultSchema = z.object({ homes: z.number(), reports: z.number() });

export type AgencyState = z.infer<typeof AgencyStateSchema>;
export type AgencyPerson = z.infer<typeof PersonSchema>;
export type AgencyInvitation = z.infer<typeof InvitationSchema>;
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

const send = (method: string, body?: unknown): RequestInit => ({ method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });

export function agencyApi(getToken: GetToken) {
  const change = (path: string, method: string, body?: unknown): Promise<AgencyState> => request<AgencyState>(getToken, path, AgencyStateSchema, send(method, body));
  const one = encodeURIComponent;
  return {
    read: () => request<AgencyState>(getToken, "/agency", AgencyStateSchema),
    create: (details: AgencyChange) => change("/agency", "POST", details),
    update: (details: AgencyChange) => change("/agency", "PATCH", details),
    updateMe: (details: PersonChange) => change("/agency/me", "PATCH", details),
    invite: (email: string) => change("/agency/invitations", "POST", { email }),
    withdraw: (invitationId: string) => change(`/agency/invitations/${one(invitationId)}`, "DELETE"),
    accept: (invitationId: string) => change(`/agency/invitations/${one(invitationId)}/accept`, "POST"),
    /** An owner removes somebody, or an agent leaves. */
    removePerson: (personId: string) => change(`/agency/members/${one(personId)}`, "DELETE"),
    /** Owners only. The agency's only owner stays one. */
    setRole: (personId: string, role: AgencyPerson["role"]) => change(`/agency/members/${one(personId)}`, "PATCH", { role }),
    // The agency on screen is named only so that a page left open is refused once the person works elsewhere.
    listRecords: (agencyId: string, after: number, view: string): Promise<RecordPage> => request<RecordPage>(getToken, `/agency/records?after=${after}&agency_id=${one(agencyId)}&view=${one(view)}`, RecordPageSchema),
    saveRecords: (agencyId: string, changes: readonly RecordChange[]) => request(getToken, "/agency/records", SaveResultSchema, send("POST", { changes, agency_id: agencyId })),
    /** Bringing one back is saving it again, with saveRecords and no base version. */
    listRemoved: (agencyId: string, kind: RecordKind): Promise<RemovedListState> => request(getToken, `/agency/records/removed?kind=${one(kind)}&agency_id=${one(agencyId)}`, RemovedListSchema),
    /** Deletes a removed record for good. There is no undo: ask first. */
    deleteRemoved: (agencyId: string, kind: RecordKind, key: string) => deleteResource(getToken, `/agency/records/removed?kind=${one(kind)}&key=${one(key)}&agency_id=${one(agencyId)}`),
    importRecords: (agencyId: string, records: readonly NewRecord[]) => request(getToken, "/agency/import", ImportResultSchema, send("POST", { records, agency_id: agencyId })),
    /** Gives work to one member, with all that goes along. All of it or none. */
    moveWork: (agencyId: string, personId: string, items: readonly RecordName[]) => request(getToken, "/agency/work/move", MoveResultSchema, send("POST", { agency_id: agencyId, to: personId, items })),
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
