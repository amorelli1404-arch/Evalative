/**
 * lib/presentationLink.ts
 *
 * What a client opens by a private link (pages/r/[token].tsx): a copy of the
 * approved presentation, from the account service, without signing in. The
 * server gives one answer for a link that expired, was turned off or never
 * was, so this knows no more than that it does not work. One that was opened
 * too often is refused for a while, in the server's own words.
 */

import { z } from "zod";
import { API_BASE_URL } from "./api/config";
import type { PresentationDocument } from "./listingPresentation";

const TIMEOUT_MS = 20_000;
const NOT_FOUND = 404;
const TOO_MUCH = 429;
/** What may be linked on the page: another kind of address could run something in it. */
const WEB_ADDRESS = /^https?:\/\//i;
const PICTURE = /^data:image\/(png|jpeg|webp);base64,/;

const TableSchema = z.object({ caption: z.string(), columns: z.array(z.object({ label: z.string(), isNumeric: z.boolean() })), rows: z.array(z.array(z.string())), resultRows: z.number().optional() });
const SectionSchema = z.object({
  number: z.number(), title: z.string(), lines: z.array(z.string()), rows: z.array(z.object({ label: z.string(), value: z.string(), note: z.string().optional() })),
  tables: z.array(TableSchema), notes: z.array(z.string()), steps: z.array(z.string()).optional(), screenNote: z.string().nullable(),
});
const SummarySchema = z.object({
  low: z.number(), midpoint: z.number(), high: z.number(), saleCount: z.number(), prices: z.array(z.object({ label: z.string(), price: z.number(), isRecommended: z.boolean() })),
  recommendedPlace: z.string().nullable(), evidence: z.string(), evidenceReason: z.string(),
});
const DocumentSchema = z.object({
  mark: z.object({ label: z.string(), text: z.string() }).optional(), summary: SummarySchema.optional(), title: z.string().optional(), sampleBanner: z.string().optional(), fileName: z.string(),
  agencyName: z.string().nullable(), preparedOn: z.string(), isSample: z.boolean(), address: z.string(), locality: z.string(), facts: z.string(), preparedFor: z.string().nullable(),
  preparedBy: z.array(z.string()), website: z.string().nullable().transform((address) => (address !== null && WEB_ADDRESS.test(address) ? address : null)), listingAgent: z.string().nullable(),
  sections: z.array(SectionSchema), sources: z.array(z.string()), disclaimer: z.string(), gaps: z.array(z.string()),
}) satisfies z.ZodType<PresentationDocument>;

const SharedSchema = z.object({
  document: DocumentSchema,
  agency: z.object({ agency_name: z.string(), logo: z.string().nullable().transform((logo) => (logo !== null && PICTURE.test(logo) ? logo : null)), brand_color: z.string().nullable() }),
  expires_at: z.string(),
});
export type SharedPresentation = z.infer<typeof SharedSchema>;
export type SharedResult = { status: "open"; shared: SharedPresentation } | { status: "gone" } | { status: "refused"; reason: string } | { status: "failed" };
const RefusalSchema = z.object({ detail: z.string().min(1) });

async function readRefusal(response: Response): Promise<SharedResult> {
  const read = RefusalSchema.safeParse(await response.json());
  return read.success ? { status: "refused", reason: read.data.detail } : { status: "failed" };
}

export const presentationLinkPath = (shareToken: string): string => `/r/${encodeURIComponent(shareToken)}`;

export async function openPresentationLink(shareToken: string): Promise<SharedResult> {
  if (!API_BASE_URL) return { status: "failed" };
  try {
    const response = await fetch(`${API_BASE_URL}/shared-reports/presentation/${encodeURIComponent(shareToken)}`, { cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (response.status === NOT_FOUND) return { status: "gone" };
    if (response.status === TOO_MUCH) return await readRefusal(response);
    const read = SharedSchema.safeParse(response.ok ? await response.json() : null);
    return read.success ? { status: "open", shared: read.data } : { status: "failed" };
  } catch {
    return { status: "failed" }; // the page says so and offers to try again
  }
}
