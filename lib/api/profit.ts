/**
 * lib/api/profit.ts
 *
 * What owners enter about closed deals, splits and costs
 * (routes/agency_profit.py). The service refuses everybody who is not an
 * owner of the agency, for reading and for saving. It keeps what was entered
 * and works nothing out; lib/profit does.
 */

import { z } from "zod";
import type { AgentCost, AgentTerms, CostKind, ProfitDeal, ProfitRecords, SplitBase } from "../profit/types";
import { request, type GetToken } from "./client";

const PROFIT_PATH = "/agency/profit";

const AgentSchema = z.object({ id: z.string().nullable(), name: z.string() });
const BaseSchema = z.enum(["commission", "after_referral", "after_fees"]).nullable() satisfies z.ZodType<SplitBase | null>;
const cents = z.number().int();

const DealSchema = z.object({
  address: z.string(), closedOn: z.string(), salePrice: cents.nullable(), commission: cents.nullable(), referralFee: cents.nullable(), franchiseFee: cents.nullable(),
  otherCosts: cents.nullable(), splitBase: BaseSchema, note: z.string(), sourceKey: z.string().nullable(),
  agents: z.array(AgentSchema.extend({ share: z.number(), split: z.number().nullable(), pay: cents.nullable() })).min(1),
});
const TermsSchema = z.object({ agent: AgentSchema, startsOn: z.string(), split: z.number(), splitBase: BaseSchema, cap: cents.nullable(), capYearStarts: z.string().nullable(), capUsed: cents.nullable() });
const CostSchema = z.object({
  agent: AgentSchema, kind: z.enum(["leads", "software", "marketing", "other"]) satisfies z.ZodType<CostKind>, amount: cents, startsOn: z.string(), isMonthly: z.boolean(),
  endsOn: z.string().nullable(), note: z.string(),
});

const Envelope = z.object({ id: z.string(), version: z.number(), created_at: z.string() });
const RecordSchema = z.discriminatedUnion("kind", [
  Envelope.extend({ kind: z.literal("deal"), data: DealSchema }),
  Envelope.extend({ kind: z.literal("terms"), data: TermsSchema }),
  Envelope.extend({ kind: z.literal("cost"), data: CostSchema }),
]);
const StateSchema = z.object({ records: z.array(RecordSchema) });
type Stored = z.infer<typeof RecordSchema>;

/** What a form makes: everything but what the service adds. */
type Entered<T> = Omit<T, "id" | "version" | "createdAt">;
export type DealData = Entered<ProfitDeal>;
export type TermsData = Entered<AgentTerms>;
export type CostData = Entered<AgentCost>;

/** `id` and `version` of what it replaces; a new one has no version. Without `data` it is removed for good. */
export type ProfitChange = { id: string; version: number | null } & (
  | { kind: "deal"; data: DealData | null }
  | { kind: "terms"; data: TermsData | null }
  | { kind: "cost"; data: CostData | null }
);
/** As many as one request can hold. They are saved together or not at all. */
export const MAX_PROFIT_CHANGES = 200;

const headOf = ({ id, version, created_at: createdAt }: Stored) => ({ id, version, createdAt });

function toRecords({ records }: z.infer<typeof StateSchema>): ProfitRecords {
  return {
    deals: records.flatMap((one) => (one.kind === "deal" ? [{ ...one.data, ...headOf(one) }] : [])),
    terms: records.flatMap((one) => (one.kind === "terms" ? [{ ...one.data, ...headOf(one) }] : [])),
    costs: records.flatMap((one) => (one.kind === "cost" ? [{ ...one.data, ...headOf(one) }] : [])),
  };
}

const pathOf = (path: string, agencyId: string): string => `${path}?agency_id=${encodeURIComponent(agencyId)}`;

export async function getProfit(getToken: GetToken, agencyId: string): Promise<ProfitRecords> {
  return toRecords(await request(getToken, pathOf(PROFIT_PATH, agencyId), StateSchema));
}

/** Everything as it is after the change. */
export async function saveProfit(getToken: GetToken, agencyId: string, changes: readonly ProfitChange[]): Promise<ProfitRecords> {
  const body = { changes: changes.map(({ id, kind, version, data }) => ({ id, kind, base_version: version, data })) };
  return toRecords(await request(getToken, pathOf(`${PROFIT_PATH}/records`, agencyId), StateSchema, { method: "POST", body: JSON.stringify(body) }));
}
