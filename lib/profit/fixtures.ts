/** lib/profit/fixtures.ts: made-up people, deals and costs for the tests beside it. */

import type { AgentCost, AgentRef, AgentTerms, DealAgent, ProfitDeal } from "./types";

const amy: AgentRef = { id: "amy", name: "Amy" };
const ben: AgentRef = { id: "ben", name: "Ben" };
const head = { version: 1, createdAt: "2026-12-01T00:00:00Z" };
const on = (agent: AgentRef, own: Partial<DealAgent> = {}): DealAgent => ({ ...agent, share: 100, split: null, pay: null, ...own });

export const agentProfitFixtures = {
  amy, ben, team: [amy, ben], on,
  deal: (own: Partial<ProfitDeal>): ProfitDeal => ({
    ...head, id: "deal", address: "12 Oak Ave", closedOn: "2026-11-20", salePrice: null, commission: 1_000_000, referralFee: 0, franchiseFee: 0, otherCosts: 0,
    splitBase: null, agents: [on(amy)], note: "", sourceKey: null, ...own,
  }),
  terms: (own: Partial<AgentTerms>): AgentTerms => ({ ...head, id: "terms", agent: amy, startsOn: "2026-01-01", split: 70, splitBase: null, cap: null, capYearStarts: null, capUsed: null, ...own }),
  cost: (own: Partial<AgentCost>): AgentCost => ({ ...head, id: "cost", agent: amy, kind: "leads", amount: 10_000, startsOn: "2026-11-01", isMonthly: false, endsOn: null, note: "", ...own }),
};
