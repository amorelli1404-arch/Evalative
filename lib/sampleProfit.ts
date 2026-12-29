/**
 * lib/sampleProfit.ts
 *
 * The made-up closed deals, splits and costs of the sample agency
 * (lib/sampleAgency.ts), as an owner would have entered them. What each deal
 * comes to is worked out by lib/profit, like any other. They change for the
 * visit only and are never stored or sent.
 *
 * Deals are dated in this month and the ones before it, whatever day it is.
 * The sale prices are left blank: no commission rate is ever suggested, not
 * even in a sample.
 */

import type { ProfitChange } from "./api/profit";
import { addMonths, periodOf } from "./profit/periods";
import type { AgentCost, AgentTerms, DealAgent, ProfitDeal, ProfitRecords } from "./profit/types";
import { ALEX, CASEY, ROBIN, type SampleMember } from "./sampleTeam";

const DOLLAR = 100;
/** Deals of this month closed on its first days, or today where it has only just begun. */
const dayIn = (today: string, monthsBack: number, date: number): string => {
  const day = `${periodOf("month", today, -monthsBack).from.slice(0, 8)}${String(date).padStart(2, "0")}`;
  return day > today ? today : day;
};

type SampleDeal = readonly [address: string, monthsBack: number, date: number, commission: number, agents: readonly SampleMember[], costs?: Partial<Pick<ProfitDeal, "referralFee" | "franchiseFee" | "otherCosts">>];
const DEALS: readonly SampleDeal[] = [
  ["26 Specimen Street", 0, 2, 12_600, [CASEY]],
  ["45 Example Court", 0, 4, 17_400, [ALEX, ROBIN], { otherCosts: 350 * DOLLAR }],
  // One amount is not in yet, so the deal is in no total: the page asks for it.
  ["8 Placeholder Road", 0, 5, 9_800, [CASEY], { referralFee: null }],
  ["133 Model Drive", 1, 9, 11_250, [ROBIN], { referralFee: 2_250 * DOLLAR }],
  ["59 Trial Court", 1, 21, 8_900, [CASEY]],
  ["17 Example Hill", 2, 14, 13_700, [CASEY]],
  ["204 Demo Avenue", 4, 11, 8_100, [ROBIN]],
];

const COMMISSION_BASE = "commission";
const whole = (member: SampleMember, count: number): DealAgent => ({ ...member, share: 100 / count, split: null, pay: null });

/** The sample agency's deals, splits and costs as they stand on `today` (YYYY-MM-DD). */
export function sampleProfit(today: string): ProfitRecords {
  const head = { version: 1, createdAt: `${today}T00:00:00.000Z` };
  // Before the first deal, so that every deal has a split.
  const startsOn = addMonths(periodOf("month", today).from, -12);
  const terms = (key: number, agent: SampleMember, split: number, cap: number | null): AgentTerms => ({
    ...head, id: `sample-terms-${key}`, agent, startsOn, split, splitBase: COMMISSION_BASE, cap: cap === null ? null : cap * DOLLAR, capYearStarts: cap === null ? null : "01-01", capUsed: null,
  });
  const cost = (key: number, rest: Pick<AgentCost, "agent" | "kind" | "amount" | "isMonthly" | "startsOn" | "note">): AgentCost => ({ ...head, id: `sample-cost-${key}`, endsOn: null, ...rest });
  return {
    deals: DEALS.map(([address, monthsBack, date, commission, agents, costs = {}], index): ProfitDeal => ({
      ...head, id: `sample-deal-${index + 1}`, address, closedOn: dayIn(today, monthsBack, date), salePrice: null, commission: commission * DOLLAR, referralFee: 0, franchiseFee: 0, otherCosts: 0,
      splitBase: null, agents: agents.map((agent) => whole(agent, agents.length)), note: "", sourceKey: null, ...costs,
    })),
    terms: [terms(1, ALEX, 80, null), terms(2, CASEY, 70, null), terms(3, ROBIN, 75, 16_000)],
    costs: [
      cost(1, { agent: CASEY, kind: "leads", amount: 240 * DOLLAR, isMonthly: true, startsOn, note: "" }),
      cost(2, { agent: ROBIN, kind: "software", amount: 65 * DOLLAR, isMonthly: true, startsOn, note: "" }),
      cost(3, { agent: ROBIN, kind: "marketing", amount: 180 * DOLLAR, isMonthly: false, startsOn: dayIn(today, 1, 6), note: "Yard signs" }),
    ],
  };
}

/** One list with a record added, replaced or taken away, as the service would answer. */
function withRecord<T extends { id: string; version: number; createdAt: string }>(list: readonly T[], { id, version }: ProfitChange, data: Omit<T, "id" | "version" | "createdAt"> | null, now: Date): T[] {
  if (data === null) return list.filter((one) => one.id !== id);
  const before = list.find((one) => one.id === id);
  const saved = { ...data, id, version: (version ?? 0) + 1, createdAt: before?.createdAt ?? now.toISOString() } as T;
  return before === undefined ? [...list, saved] : list.map((one) => (one.id === id ? saved : one));
}

export function withProfitChanges(records: ProfitRecords, changes: readonly ProfitChange[], now: Date): ProfitRecords {
  return changes.reduce<ProfitRecords>((after, change) => {
    if (change.kind === "deal") return { ...after, deals: withRecord(after.deals, change, change.data, now) };
    if (change.kind === "terms") return { ...after, terms: withRecord(after.terms, change, change.data, now) };
    return { ...after, costs: withRecord(after.costs, change, change.data, now) };
  }, records);
}
