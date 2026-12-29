/**
 * lib/profit/dealProfit.ts
 *
 * What the agency keeps of each closed deal:
 *
 *   agency keeps = commission received - agent pay - referral fee
 *                  - franchise fee - other deal costs
 *
 * Agent pay follows the split of the deal, or else the agent's usual terms on
 * the closing day. With an annual cap the agency's side of the splits stops
 * at the cap, and the agent gets the rest, also within the one deal that
 * crosses it. That needs every earlier deal of the cap year, so deals are
 * worked out in the order they closed.
 *
 * Nothing is guessed. A deal with anything missing says what, and counts in
 * no total until it is entered.
 */

import type { AgentRef, AgentTerms, DealAgent, ProfitDeal, ProfitRecords, SplitBase } from "./types";

/** One agent's side of a deal. */
export interface AgentPart {
  /** The same person has the same key everywhere (agentKeys). */
  key: string;
  name: string;
  share: number;
  commission: number;
  fees: number;
  pay: number;
  keeps: number;
  /** The agency's side of the split, which is what counts toward a cap. Null when the split has no basis to say it. */
  kept: number | null;
  /** Where the deal left them against their cap, when they have one. */
  cap: { limit: number; before: number; after: number } | null;
}

export interface DealResult {
  deal: ProfitDeal;
  /** Everybody on it, also while something is missing. */
  agentKeys: string[];
  /** For each of them, what the agency kept from their split. Known before the deal is complete when only a cost is missing. */
  kept: (number | null)[];
  /** What has to be entered before it counts. Empty when it counts. */
  missing: string[];
  /** Null while anything is missing. */
  figures: { commission: number; pay: number; fees: number; keeps: number; parts: AgentPart[] } | null;
}

const MILLI = 1_000;
const WHOLE = 100 * MILLI;

/** `percent` of an amount, to the cent. Whole numbers all the way, so 72.5% is exactly that. */
const partOf = (cents: number, percent: number): number => Math.round((cents * Math.round(percent * MILLI)) / WHOLE);

/** An amount divided by shares, to the cent and with nothing lost or added. */
export function divide(cents: number, shares: readonly number[]): number[] {
  const ends = shares.map((_, index) => partOf(cents, shares.slice(0, index + 1).reduce((sum, share) => sum + share, 0)));
  return ends.map((end, index) => end - (ends[index - 1] ?? 0));
}

const nameKey = (name: string): string => name.replace(/\s+/g, " ").trim().toLowerCase();

/** Tells people apart: by id, and somebody entered by name only is the one person who has that name. */
export function agentKeys(records: ProfitRecords, team: readonly AgentRef[]): (agent: AgentRef) => string {
  const entered = [...records.deals.flatMap(({ agents }) => agents), ...records.terms.map(({ agent }) => agent), ...records.costs.map(({ agent }) => agent)];
  const idsOf = [...team, ...entered].reduce((found, { id, name }) => {
    if (id !== null) found.set(nameKey(name), new Set([...Array.from(found.get(nameKey(name)) ?? []), id]));
    return found;
  }, new Map<string, Set<string>>());
  return ({ id, name }) => {
    const ids = Array.from(idsOf.get(nameKey(name)) ?? []);
    return id ?? (ids.length === 1 ? ids[0] : `name:${nameKey(name)}`);
  };
}

/** The terms that held on a day. */
export function termsOn(terms: readonly AgentTerms[], day: string): AgentTerms | null {
  const started = terms.filter(({ startsOn }) => startsOn <= day);
  return [...started].sort((a, b) => b.startsOn.localeCompare(a.startsOn) || b.createdAt.localeCompare(a.createdAt))[0] ?? null;
}

/** The first day of the cap year a day is in. */
export function capYearStart(day: string, starts: string): string {
  const year = Number(day.slice(0, 4));
  return day.slice(5) >= starts ? `${year}-${starts}` : `${year - 1}-${starts}`;
}

/** What the agency kept from one agent's split on one deal. Null when it is not known. */
interface CapEntry {
  closedOn: string;
  address: string;
  kept: number | null;
}

interface CapState {
  used: number;
  /** An earlier deal of the cap year that is not complete. */
  unknown: CapEntry | null;
}

function capState(entries: readonly CapEntry[], terms: readonly AgentTerms[], current: AgentTerms, day: string): CapState {
  const from = capYearStart(day, current.capYearStarts ?? "01-01");
  const inYear = entries.filter(({ closedOn }) => closedOn >= from);
  const before = terms.filter(({ startsOn }) => startsOn >= from && startsOn <= day).reduce((sum, { capUsed }) => sum + (capUsed ?? 0), 0);
  return { used: inYear.reduce((sum, { kept }) => sum + (kept ?? 0), before), unknown: inYear.find(({ kept }) => kept === null) ?? null };
}

/** The amount the split is a part of, or what is missing to know it. */
function splitBaseOf({ commission, referralFee, franchiseFee, splitBase }: ProfitDeal, usual: SplitBase | null): { cents: number } | { missing: string | null } {
  // Said already, once for the deal.
  if (commission === null) return { missing: null };
  const base = splitBase ?? usual;
  if (base === "commission" || (referralFee === 0 && franchiseFee === 0)) return { cents: commission };
  if (referralFee === null || (franchiseFee === null && base !== "after_referral")) return { missing: null };
  if (base === null) return { missing: "What the split is taken from" };
  return { cents: Math.max(0, commission - referralFee - (base === "after_fees" ? franchiseFee ?? 0 : 0)) };
}

/** Whether a cap that started after a deal, in the same cap year, has to know what the agency kept from it. */
const isCappedLater = (terms: readonly AgentTerms[], day: string): boolean =>
  terms.some(({ cap, capYearStarts, startsOn }) => cap !== null && startsOn > day && capYearStart(startsOn, capYearStarts ?? "01-01") <= day);

interface PaidPart {
  pay: number | null;
  /** For the cap: what the agency kept from the split. */
  kept: number | null;
  cap: AgentPart["cap"];
  missing: string[];
}

const UNKNOWN: Omit<PaidPart, "missing"> = { pay: null, kept: null, cap: null };

function payFor(deal: ProfitDeal, agent: DealAgent, index: number, terms: readonly AgentTerms[], entries: readonly CapEntry[]): PaidPart {
  const usual = termsOn(terms, deal.closedOn);
  const base = splitBaseOf(deal, usual?.splitBase ?? null);
  const limit = usual?.cap ?? null;
  const split = agent.split ?? usual?.split ?? null;
  const own = "cents" in base ? divide(base.cents, deal.agents.map(({ share }) => share))[index] : null;
  // An amount that was agreed needs no split. With a cap it does: what the agency kept counts toward it.
  if (agent.pay !== null && (own !== null || (limit === null && !isCappedLater(terms, deal.closedOn)))) return { pay: agent.pay, kept: own === null ? null : Math.max(0, own - agent.pay), cap: null, missing: [] };
  const missing = [agent.pay === null && split === null ? `The split for ${agent.name}` : null, "missing" in base ? base.missing : null].filter((text): text is string => text !== null);
  if (own === null || split === null) return { ...UNKNOWN, missing };
  const agencySide = own - partOf(own, split);
  if (limit === null || usual === null) return { pay: own - agencySide, kept: agencySide, cap: null, missing: [] };
  const state = capState(entries, terms, usual, deal.closedOn);
  const left = Math.max(0, limit - state.used);
  // Once the cap is reached without it, an unfinished earlier deal changes nothing.
  if (state.unknown !== null && left > 0 && agencySide > 0) return { ...UNKNOWN, missing: [`${state.unknown.address} closed earlier in ${agent.name}'s cap year and is not complete`] };
  const kept = Math.min(agencySide, left);
  return { pay: own - kept, kept, cap: { limit, before: Math.min(limit, state.used), after: Math.min(limit, state.used + kept) }, missing: [] };
}

const AMOUNTS = { commission: "Commission received", referralFee: "Referral fee", franchiseFee: "Franchise fee", otherCosts: "Other deal costs" } as const;
const isMissing = (deal: ProfitDeal) => (Object.keys(AMOUNTS) as (keyof typeof AMOUNTS)[]).filter((field) => deal[field] === null).map((field) => AMOUNTS[field]);

function resultOf(deal: ProfitDeal, keys: string[], paid: readonly PaidPart[]): DealResult {
  const kept = paid.map((part) => part.kept);
  const missing = Array.from(new Set([...isMissing(deal), ...paid.flatMap((part) => part.missing)]));
  const { commission, referralFee, franchiseFee, otherCosts } = deal;
  if (missing.length > 0 || commission === null || referralFee === null || franchiseFee === null || otherCosts === null) return { deal, agentKeys: keys, kept, missing, figures: null };
  const shares = deal.agents.map(({ share }) => share);
  const fees = referralFee + franchiseFee + otherCosts;
  const [commissions, feeParts] = [divide(commission, shares), divide(fees, shares)];
  const parts = deal.agents.map(({ name, share }, index): AgentPart => {
    const pay = paid[index].pay ?? 0;
    return { key: keys[index], name, share, commission: commissions[index], fees: feeParts[index], pay, keeps: commissions[index] - pay - feeParts[index], kept: paid[index].kept, cap: paid[index].cap };
  });
  const pay = parts.reduce((sum, part) => sum + part.pay, 0);
  return { deal, agentKeys: keys, kept, missing: [], figures: { commission, pay, fees, keeps: commission - pay - fees, parts } };
}

/** Every deal, the last closed first. */
export function dealResults(records: ProfitRecords, keyOf: (agent: AgentRef) => string): DealResult[] {
  const inOrder = [...records.deals].sort((a, b) => a.closedOn.localeCompare(b.closedOn) || a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
  const termsOf = new Map<string, AgentTerms[]>();
  records.terms.forEach((terms) => termsOf.set(keyOf(terms.agent), [...(termsOf.get(keyOf(terms.agent)) ?? []), terms]));
  const entriesOf = new Map<string, CapEntry[]>();
  const results = inOrder.map((deal) => {
    const keys = deal.agents.map(keyOf);
    const paid = deal.agents.map((agent, index) => payFor(deal, agent, index, termsOf.get(keys[index]) ?? [], entriesOf.get(keys[index]) ?? []));
    keys.forEach((key, index) => entriesOf.set(key, [...(entriesOf.get(key) ?? []), { closedOn: deal.closedOn, address: deal.address, kept: paid[index].kept }]));
    return resultOf(deal, keys, paid);
  });
  return results.reverse();
}

export interface CapProgress {
  limit: number;
  used: number;
  /** The first day of the cap year. */
  from: string;
  /** Deals of the cap year with something missing that decides what counts, so more may. */
  unknown: number;
}

/** How far somebody is toward their cap on a day. Null without a cap. */
export function capProgress(key: string, terms: readonly AgentTerms[], results: readonly DealResult[], day: string): CapProgress | null {
  const current = termsOn(terms, day);
  if (current === null || current.cap === null) return null;
  const entries = results
    .filter(({ deal, agentKeys: keys }) => keys.includes(key) && deal.closedOn <= day)
    .map(({ deal, agentKeys: keys, kept }): CapEntry => ({ closedOn: deal.closedOn, address: deal.address, kept: kept[keys.indexOf(key)] }));
  const from = capYearStart(day, current.capYearStarts ?? "01-01");
  return { limit: current.cap, used: Math.min(current.cap, capState(entries, terms, current, day).used), from, unknown: entries.filter(({ closedOn, kept }) => closedOn >= from && kept === null).length };
}
