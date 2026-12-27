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
import { request, type GetToken } from "./client";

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

export const AgencyStateSchema = z.object({
  agency: AgencySchema.nullable(),
  role: z.enum(["owner", "agent"]).nullable(),
  contact: Contact,
  team: z.array(PersonSchema),
  invitations: z.array(InvitationSchema),
  invitations_for_you: z.array(z.object({ id: z.string(), agency_name: z.string() })),
  seat_limit: z.number(),
  seats_used: z.number(),
});

const RecordStateSchema = z.object({
  kind: z.string().transform((kind) => kind as RecordKind),
  key: z.string(),
  version: z.number(),
  created_at: z.string(),
  data: z.record(z.string(), z.unknown()).nullable(),
});

const RecordPageSchema = z.object({ records: z.array(RecordStateSchema), next_after: z.number(), has_more: z.boolean() });
const SaveResultSchema = z.object({
  results: z.array(z.object({ version: z.number().nullish(), current: RecordStateSchema.nullish(), refused: z.string().nullish() })),
});
const ImportResultSchema = z.object({ added: z.number(), already_there: z.number() });
const HomesResultSchema = z.object({ homes: z.number(), reports: z.number() });

export type AgencyState = z.infer<typeof AgencyStateSchema>;
export type AgencyPerson = z.infer<typeof PersonSchema>;
export type AgencyInvitation = z.infer<typeof InvitationSchema>;
export type RecordState = z.infer<typeof RecordStateSchema>;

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
    // The agency on screen is named only so that a page left open is refused once the person works elsewhere.
    listRecords: (agencyId: string, after: number) => request(getToken, `/agency/records?after=${after}&agency_id=${one(agencyId)}`, RecordPageSchema),
    saveRecords: (agencyId: string, changes: readonly RecordChange[]) => request(getToken, "/agency/records", SaveResultSchema, send("POST", { changes, agency_id: agencyId })),
    importRecords: (agencyId: string, records: readonly NewRecord[]) => request(getToken, "/agency/import", ImportResultSchema, send("POST", { records, agency_id: agencyId })),
    /** Shares the homes this account looked up, and its saved reports. */
    importHomes: () => request(getToken, "/agency/import/homes", HomesResultSchema, send("POST")),
  };
}

export type AgencyApi = ReturnType<typeof agencyApi>;
