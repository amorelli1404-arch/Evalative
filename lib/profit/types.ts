/**
 * lib/profit/types.ts
 *
 * What an owner enters to see what each agent brings the agency. Every amount
 * is in whole cents and every percentage has at most three decimals. Null is
 * "not entered", which is never read as zero: an owner who had no referral
 * fee enters 0.
 *
 * Only owners are ever sent any of this (the API's routes/agency_profit.py).
 */

/** Beside every figure made from this, on the page and in a download. */
export const ESTIMATE_NOTE = "A management estimate from the figures you entered. It is not accounting, payroll or tax advice.";

/** Somebody at the agency by their member id, or a name alone for somebody who does not use Evalative. */
export interface AgentRef {
  id: string | null;
  name: string;
}

/** What an agent's split is a part of. Agencies differ, so it is asked and never assumed. */
export const SPLIT_BASES = {
  commission: "The full commission",
  after_referral: "The commission after the referral fee",
  after_fees: "The commission after the referral and franchise fees",
} as const;
export type SplitBase = keyof typeof SPLIT_BASES;

export interface DealAgent extends AgentRef {
  /** Their part of the deal in percent. Together 100. */
  share: number;
  /** What they get of it in percent, for this deal only. Null uses their usual terms. */
  split: number | null;
  /** What they were paid, for a deal that followed no split. It takes the place of the split. */
  pay: number | null;
}

export interface ProfitDeal {
  id: string;
  version: number;
  createdAt: string;
  address: string;
  /** YYYY-MM-DD */
  closedOn: string;
  salePrice: number | null;
  /** What the agency received, before anybody was paid. */
  commission: number | null;
  referralFee: number | null;
  franchiseFee: number | null;
  otherCosts: number | null;
  /** For this deal only. Null uses the agent's usual terms. */
  splitBase: SplitBase | null;
  agents: DealAgent[];
  note: string;
  /** The closed listing or past deal it was started from: "listing:<id>" or "past:<id>". */
  sourceKey: string | null;
}

/** An agent's usual terms from a day on. Changed terms are new ones from a later day, so older deals keep theirs. */
export interface AgentTerms {
  id: string;
  version: number;
  createdAt: string;
  agent: AgentRef;
  startsOn: string;
  split: number;
  splitBase: SplitBase | null;
  /** The most the agency keeps from their splits in one cap year. Null is no cap. */
  cap: number | null;
  /** The day each cap year starts, MM-DD. Set with a cap. */
  capYearStarts: string | null;
  /** Counted toward the cap in that cap year outside the deals entered here. */
  capUsed: number | null;
}

export const COST_KINDS = { leads: "Leads", software: "Software", marketing: "Marketing", other: "Other" } as const;
export type CostKind = keyof typeof COST_KINDS;

/** A cost the owner puts down to one agent. */
export interface AgentCost {
  id: string;
  version: number;
  createdAt: string;
  agent: AgentRef;
  kind: CostKind;
  amount: number;
  /** The day of it, or of the first one. */
  startsOn: string;
  isMonthly: boolean;
  /** The last day a monthly cost can fall on. Null goes on. */
  endsOn: string | null;
  note: string;
}

export interface ProfitRecords {
  deals: ProfitDeal[];
  terms: AgentTerms[];
  costs: AgentCost[];
}
