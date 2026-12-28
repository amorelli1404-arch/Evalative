/**
 * lib/profit/dealForm.ts
 *
 * What is typed about a closed deal, and the deal it makes. An amount may be
 * left blank: it is kept as not entered, and the deal counts once it is
 * there. Nothing is filled in for the owner, least of all a commission or a split.
 */

import type { DealData } from "../api/profit";
import { isDay, tidy } from "../listings";
import { centsDraft, readCents, readPercent } from "./money";
import type { AgentRef, ProfitDeal, SplitBase } from "./types";

export const MAX_DEAL_AGENTS = 6;
export const MAX_ADDRESS = 200;
export const MAX_NAME = 120;
export const MAX_NOTE = 300;
export const FIRST_DAY = "1990-01-01";

export const DEAL_AMOUNTS = {
  salePrice: "Sale price",
  commission: "Commission your agency received",
  referralFee: "Referral fee paid",
  franchiseFee: "Franchise fee",
  otherCosts: "Other deal costs",
} as const;
export type DealAmount = keyof typeof DEAL_AMOUNTS;
export const DEAL_AMOUNT_KEYS = Object.keys(DEAL_AMOUNTS) as DealAmount[];

/** How an agent's pay is found: their usual terms, a split for this deal, or the amount itself. */
export type PayMethod = "usual" | "split" | "amount";

export interface AgentDraft {
  agent: AgentRef;
  share: string;
  method: PayMethod;
  split: string;
  pay: string;
}

export interface DealDraft extends Record<DealAmount, string> {
  address: string;
  closedOn: string | null;
  splitBase: SplitBase | "";
  agents: AgentDraft[];
  note: string;
  sourceKey: string | null;
}

export type DealErrors = Partial<Record<DealAmount | "address" | "closedOn" | "note" | "agents" | `agent${number}` | `share${number}` | `split${number}` | `pay${number}`, string>>;

export const NO_AGENT: AgentRef = { id: null, name: "" };
export const newAgentDraft = (agent: AgentRef = NO_AGENT): AgentDraft => ({ agent, share: "", method: "usual", split: "", pay: "" });
export const newDealDraft = (known: Partial<Pick<DealDraft, "address" | "closedOn" | "sourceKey">> & { agent?: AgentRef } = {}): DealDraft => ({
  address: known.address ?? "", closedOn: known.closedOn ?? null, sourceKey: known.sourceKey ?? null,
  salePrice: "", commission: "", referralFee: "", franchiseFee: "", otherCosts: "", splitBase: "", agents: [newAgentDraft(known.agent)], note: "",
});

const percentDraft = (percent: number | null): string => (percent === null ? "" : String(percent));

export function draftOfDeal(deal: ProfitDeal): DealDraft {
  return {
    address: deal.address, closedOn: deal.closedOn, sourceKey: deal.sourceKey, note: deal.note, splitBase: deal.splitBase ?? "",
    salePrice: centsDraft(deal.salePrice), commission: centsDraft(deal.commission), referralFee: centsDraft(deal.referralFee), franchiseFee: centsDraft(deal.franchiseFee), otherCosts: centsDraft(deal.otherCosts),
    agents: deal.agents.map(({ id, name, share, split, pay }) => ({
      agent: { id, name }, share: deal.agents.length === 1 ? "" : percentDraft(share), method: pay !== null ? "amount" : split !== null ? "split" : "usual", split: percentDraft(split), pay: centsDraft(pay),
    })),
  };
}

export const AMOUNT_ERROR = "Enter an amount in dollars, such as 6,500. Enter 0 if there is none.";
export const PERCENT_ERROR = "Enter a percentage from 0 to 100.";

/** Tells people apart. The page knows who a typed name belongs to (agentKeys). */
export type KeyOf = (agent: AgentRef) => string;
const plainKey: KeyOf = ({ id, name }) => id ?? name.trim().toLowerCase();

function readAgents(drafts: readonly AgentDraft[], keyOf: KeyOf): { agents: DealData["agents"]; errors: DealErrors } {
  const isAlone = drafts.length === 1;
  const errors: DealErrors = {};
  const agents = drafts.map(({ agent, share, method, split, pay }, index) => {
    const parts = isAlone ? 100 : readPercent(share);
    const [ownSplit, ownPay] = [method === "split" ? readPercent(split) : null, method === "amount" ? readCents(pay) : null];
    const name = tidy(agent.name, MAX_NAME);
    if (name === "") errors[`agent${index}`] = "Choose the agent.";
    else if (drafts.slice(0, index).some((other) => keyOf(other.agent) === keyOf(agent))) errors[`agent${index}`] = "This agent is on the deal already.";
    if (!parts) errors[`share${index}`] = "Enter their part of the deal, such as 50.";
    if (method === "split" && typeof ownSplit !== "number") errors[`split${index}`] = PERCENT_ERROR;
    if (method === "amount" && typeof ownPay !== "number") errors[`pay${index}`] = "Enter what they were paid in dollars.";
    return { id: agent.id, name, share: parts ?? 0, split: ownSplit ?? null, pay: ownPay ?? null };
  });
  const total = Math.round(agents.reduce((sum, { share }) => sum + share, 0) * 1000) / 1000;
  const isEveryShareRead = agents.every((_, index) => errors[`share${index}`] === undefined);
  return { agents, errors: isEveryShareRead && total !== 100 ? { ...errors, agents: `The agents' parts add up to ${total}%. Together they have to be 100%.` } : errors };
}

/** The deal, or what is wrong with each field. */
export function readDealDraft(draft: DealDraft, today: string, keyOf: KeyOf = plainKey): { data: DealData } | { errors: DealErrors } {
  const amounts = DEAL_AMOUNT_KEYS.map((key) => [key, readCents(draft[key])] as const);
  const address = tidy(draft.address, MAX_ADDRESS);
  const { agents, errors: agentErrors } = readAgents(draft.agents, keyOf);
  const { closedOn } = draft;
  const dayError = !isDay(closedOn) || closedOn < FIRST_DAY ? "Enter the day the sale closed." : closedOn > today ? "This day is still to come. Enter a deal once it has closed." : undefined;
  const errors: DealErrors = {
    ...agentErrors,
    ...Object.fromEntries(amounts.filter(([, value]) => value === undefined).map(([key]) => [key, AMOUNT_ERROR])),
    ...(address === "" ? { address: "Enter the address." } : {}),
    ...(dayError === undefined ? {} : { closedOn: dayError }),
  };
  if (Object.keys(errors).length > 0 || closedOn === null) return { errors };
  const cents = Object.fromEntries(amounts.map(([key, value]) => [key, value ?? null])) as Record<DealAmount, number | null>;
  return { data: { ...cents, address, closedOn, splitBase: draft.splitBase || null, agents, note: tidy(draft.note, MAX_NOTE), sourceKey: draft.sourceKey } };
}
