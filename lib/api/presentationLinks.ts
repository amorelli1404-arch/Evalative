/**
 * lib/api/presentationLinks.ts
 *
 * The private links to an approved presentation, for the people of the agency
 * (routes/presentation_links.py). What a client opens is read by
 * lib/presentationLink.ts.
 */

import { z } from "zod";
import type { PresentationDocument } from "../listingPresentation";
import { deleteResource, request, type GetToken } from "./client";

const PATH = "/agency/presentation-links";
export const LINK_DAYS = [7, 30, 90] as const;
export type LinkDays = (typeof LINK_DAYS)[number];

const LinkSchema = z.object({
  id: z.string(), share_token: z.string(), approved_on: z.string(), has_net_proceeds: z.boolean(), created_at: z.string(), expires_at: z.string(),
  /** Null once that person's account is gone. */
  created_by: z.string().nullable(),
});
const ListSchema = z.object({ links: z.array(LinkSchema) });
export type PresentationLink = z.infer<typeof LinkSchema>;

export interface NewPresentationLink {
  /** Of the valuation's record the document was made from: another one by now is refused. */
  version: number;
  approvedOn: string;
  days: LinkDays;
  hasNetProceeds: boolean;
  document: PresentationDocument;
}

/** The key of the valuation's record, as lib/agency/sharedKeys.ts makes it. */
export const keyOf = (valuationId: string): string => encodeURIComponent(valuationId);
const query = (fields: Record<string, string>): string => `?${new URLSearchParams(fields).toString()}`;

/** The links that work now, the newest first. */
export async function getPresentationLinks(getToken: GetToken, agencyId: string, valuationId: string): Promise<PresentationLink[]> {
  return (await request(getToken, `${PATH}${query({ valuation_key: keyOf(valuationId), agency_id: agencyId })}`, ListSchema)).links;
}

/** Answers every link of the presentation, the new one first. */
export async function makePresentationLink(getToken: GetToken, agencyId: string, valuationId: string, { version, approvedOn, days, hasNetProceeds, document }: NewPresentationLink): Promise<PresentationLink[]> {
  const body = JSON.stringify({ valuation_key: keyOf(valuationId), valuation_version: version, approved_on: approvedOn, days, has_net_proceeds: hasNetProceeds, document });
  return (await request(getToken, `${PATH}${query({ agency_id: agencyId })}`, ListSchema, { method: "POST", body })).links;
}

/** At once and for good. */
export const turnOffPresentationLink = (getToken: GetToken, agencyId: string, linkId: string): Promise<void> =>
  deleteResource(getToken, `${PATH}/${encodeURIComponent(linkId)}${query({ agency_id: agencyId })}`);
