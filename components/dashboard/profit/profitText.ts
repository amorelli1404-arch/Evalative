/** components/dashboard/profit/profitText.ts: how the figures of the profit page are said. */

import { averageOf } from "../../../lib/profit/agentProfit";
import { centsText } from "../../../lib/profit/money";
import { SPLIT_BASES, type AgentTerms } from "../../../lib/profit/types";

export const dealsText = (count: number): string => `${count} ${count === 1 ? "deal" : "deals"}`;
export const notCountedText = (count: number): string => (count === 0 ? "" : `${dealsText(count)} not in the amounts: something is missing`);

interface Counted {
  deals: number;
  incomplete: number;
}

/** What the deals came to. With only unfinished ones it is not known, which is not zero. */
export const dealFigure = (cents: number, { deals, incomplete }: Counted): string => (deals === 0 && incomplete > 0 ? "Not known yet" : centsText(cents));
export function averageText(cents: number, { deals, incomplete }: Counted): string {
  const average = averageOf(cents, deals);
  return average !== null ? centsText(average) : incomplete > 0 ? "Not known yet" : "No deals";
}

/** "70% to the agent, of the full commission" */
export function termsText({ split, splitBase }: Pick<AgentTerms, "split" | "splitBase">): string {
  const base = splitBase === null ? "" : `, taken from ${SPLIT_BASES[splitBase].toLowerCase()}`;
  return `${split}% to the agent${base}`;
}
