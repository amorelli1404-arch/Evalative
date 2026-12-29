/**
 * lib/profit/agentProfit.ts
 *
 * What each agent brought the agency in a month, quarter or year:
 *
 *   agent profit = what the agency keeps of their deals
 *                  - the costs the owner put down to them
 *
 * A deal counts in the period it closed in, a cost on its day. A deal that is
 * not complete is counted apart and never as zero, and every total comes with
 * the deals and costs it is made of.
 */

import { dealResults, agentKeys, type AgentPart, type DealResult } from "./dealProfit";
import { addMonths, isIn, type Period } from "./periods";
import type { AgentCost, AgentRef, ProfitRecords } from "./types";

/** One day a cost fell on. */
export interface CostDay {
  cost: AgentCost;
  on: string;
}

/** An agent's part of a complete deal. */
export interface OwnDeal {
  result: DealResult;
  part: AgentPart;
}

export interface AgentProfit {
  key: string;
  name: string;
  deals: OwnDeal[];
  incomplete: DealResult[];
  costDays: CostDay[];
  keeps: number;
  costs: number;
  profit: number;
}

export interface ProfitReport {
  agents: AgentProfit[];
  /** The agency's own totals: a deal with two agents is one deal here, and one for each of them above. */
  deals: DealResult[];
  incomplete: DealResult[];
  costDays: CostDay[];
  keeps: number;
  costs: number;
  profit: number;
}

const sum = (amounts: readonly number[]): number => amounts.reduce((total, amount) => total + amount, 0);

/** Per deal, to the cent. Null without a deal. */
export const averageOf = (cents: number, deals: number): number | null => (deals === 0 ? null : Math.round(cents / deals));

/** The days a cost fell on in a period. One still to come is not a cost yet. */
export function costDaysIn(cost: AgentCost, period: Pick<Period, "from" | "to">, today: string): CostDay[] {
  const last = [period.to, today, cost.endsOn ?? today].sort()[0];
  if (!cost.isMonthly) return isIn(period, cost.startsOn) && cost.startsOn <= today ? [{ cost, on: cost.startsOn }] : [];
  const [fromYear, fromMonth] = cost.startsOn.split("-").map(Number);
  const [year, month] = period.from.split("-").map(Number);
  const first = Math.max(0, (year - fromYear) * 12 + month - fromMonth);
  // A period is a year at most.
  return Array.from({ length: 12 }, (_, index) => addMonths(cost.startsOn, first + index)).filter((on) => on >= period.from && on <= last).map((on) => ({ cost, on }));
}

/** The name somebody goes by: the team's, else the last one entered. */
function namesOf(records: ProfitRecords, team: readonly AgentRef[], keyOf: (agent: AgentRef) => string): Map<string, string> {
  const deals = [...records.deals].sort((a, b) => a.closedOn.localeCompare(b.closedOn));
  const entered = [...records.costs.map(({ agent }) => agent), ...records.terms.map(({ agent }) => agent), ...deals.flatMap(({ agents }) => agents)];
  return new Map([...entered, ...team].map((agent) => [keyOf(agent), agent.name]));
}

export interface ProfitBook {
  results: DealResult[];
  keyOf: (agent: AgentRef) => string;
  names: Map<string, string>;
  costs: readonly AgentCost[];
}

/** Everything worked out once; a report is a part of it. */
export function profitBook(records: ProfitRecords, team: readonly AgentRef[]): ProfitBook {
  const keyOf = agentKeys(records, team);
  return { results: dealResults(records, keyOf), keyOf, names: namesOf(records, team, keyOf), costs: records.costs };
}

export function profitReport({ results, keyOf, names, costs }: ProfitBook, period: Period, today: string): ProfitReport {
  const closed = results.filter(({ deal }) => isIn(period, deal.closedOn));
  const complete = closed.filter(({ figures }) => figures !== null);
  const incomplete = closed.filter(({ figures }) => figures === null);
  const costDays = costs.flatMap((cost) => costDaysIn(cost, period, today)).sort((a, b) => b.on.localeCompare(a.on));
  const keys = Array.from(new Set([...closed.flatMap(({ agentKeys: own }) => own), ...costDays.map(({ cost }) => keyOf(cost.agent))]));
  const agents = keys.map((key): AgentProfit => {
    const deals = complete.flatMap((result) => (result.figures?.parts ?? []).filter((part) => part.key === key).map((part) => ({ result, part })));
    const own = costDays.filter(({ cost }) => keyOf(cost.agent) === key);
    const keeps = sum(deals.map(({ part }) => part.keeps));
    const spent = sum(own.map(({ cost }) => cost.amount));
    return { key, name: names.get(key) ?? key, deals, incomplete: incomplete.filter(({ agentKeys: on }) => on.includes(key)), costDays: own, keeps, costs: spent, profit: keeps - spent };
  });
  const keeps = sum(complete.map(({ figures }) => figures?.keeps ?? 0));
  const spent = sum(costDays.map(({ cost }) => cost.amount));
  return { agents: agents.sort((a, b) => b.profit - a.profit || a.name.localeCompare(b.name)), deals: complete, incomplete, costDays, keeps, costs: spent, profit: keeps - spent };
}
