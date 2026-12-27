// components/assistant/topics.ts
//
// Everything the site's assistant can answer, for real estate agents. Ready
// answers, no AI: each one is short, plain and about what the dashboard does
// today. They stand by theme in topicsPricing.ts, topicsWork.ts and
// topicsAgency.ts; the words of the glossary are added here. Whatever another
// page says already comes from that page's own source (topicParts.ts, the plan,
// the glossary), so the assistant can never say something else.
//
// `asks` are other ways to put the question (lib/assistant/match.ts compares
// what is typed with them). `next` names the questions people tend to ask after.
//
// Never here: anything the dashboard can't do, or a result called an
// appraisal. Where an answer depends on whether homes can be looked up by
// address, both wordings stand there (lib/api/config.ts), the one for when
// they can first.

import { GLOSSARY_TERMS, glossaryEntry, type GlossaryTerm } from "../../lib/glossary";
import { isDashboard } from "./openAssistant";
import type { Topic, TopicGroup } from "./topicParts";
import { AGENCY, MORE, PLAN, TALK } from "./topicsAgency";
import { PRICING, START } from "./topicsPricing";
import { DEALS, WORK } from "./topicsWork";

export type { Topic, TopicLink } from "./topicParts";

export const GROUP_LABELS: Record<TopicGroup, string> = {
  start: "Getting started",
  pricing: "Pricing a listing",
  work: "Clients, listings and reports",
  deals: "Market and Deal Analyzer",
  agency: "Your agency and your data",
  plan: "Plan and demo",
  words: "Words explained",
  more: "Contact and the site",
};

/** The words of the glossary, each a question of its own. */
const WORD_ASKS: Partial<Record<GlossaryTerm, readonly string[]>> = {
  appreciation: ["home price growth", "how fast do prices rise", "value goes up every year"],
  holdingPeriod: ["how long the home is kept", "years until the sale"],
  closingCosts: ["fees for buying a home", "closing fees"],
  sellingCosts: ["cost of selling a home", "agent commission", "fees at the sale"],
  breakEven: ["when does buying pay off", "breakeven year"],
  grossYield: ["rental yield", "yield"],
  netYield: ["yield after costs"],
  capRate: ["capitalization rate"],
  dscr: ["debt service coverage ratio", "does the rent cover the loan"],
  cashOnCash: ["cash return", "coc return"],
  equity: ["how much of the home does the owner own"],
  ltv: ["loan to value", "loan percentage"],
  avm: ["automated valuation model"],
  vacancyAllowance: ["empty months", "vacancy rate", "vacancy"],
  dataConfidence: ["confidence score", "high medium low confidence", "valuation reliability"],
  riskGrade: ["risk rating", "how risky is it", "is it risky"],
};

const WORDS: readonly Topic[] = GLOSSARY_TERMS.map((term) => {
  const { label, definition, example } = glossaryEntry(term);
  // "Appreciation" inside a sentence, but "DSCR" and "LTV" as they are.
  const word = /^[A-Z]{2}/.test(label) ? label : label.toLowerCase();
  return {
    id: `word-${term}`,
    group: "words",
    question: `What does “${word}” mean?`,
    asks: [label, `what is ${word}`, `define ${word}`, `explain ${word}`, ...(WORD_ASKS[term] ?? [])],
    answer: example ? [definition, `For example: ${example}`] : [definition],
  };
});

export const TOPICS: readonly Topic[] = [...START, ...PRICING, ...WORK, ...DEALS, ...AGENCY, ...PLAN, ...WORDS, ...MORE, ...TALK];

export const GROUPS_IN_ORDER = Object.keys(GROUP_LABELS) as TopicGroup[];

const BY_ID = new Map(TOPICS.map((topic) => [topic.id, topic]));

export const topicOf = (id: string): Topic | null => BY_ID.get(id) ?? null;

/** The questions to begin with, by where one is. The first path that fits counts. */
const STARTERS: readonly (readonly [(pathname: string) => boolean, readonly string[]])[] = [
  [(path) => path.startsWith("/sample-dashboard"), ["what-happens-in-the-sample-dashboard", "how-does-a-valuation-work", "can-i-export-a-report", "how-do-we-start"]],
  [isDashboard, ["find-my-way", "how-does-a-valuation-work", "import-sales", "can-i-export-a-report"]],
  [(path) => path.startsWith("/pricing"), ["what-does-the-plan-include", "how-many-agents", "how-do-we-start", "what-about-cancellation-and-refunds"]],
  [(path) => path.startsWith("/book-a-demo"), ["what-does-it-cost", "what-does-the-plan-include", "can-i-try-it-first", "how-many-agents"]],
  [(path) => path.startsWith("/privacy") || path.startsWith("/terms"), ["is-my-data-saved", "delete-my-data", "what-will-you-do-with-my-address", "contact-a-person"]],
  [() => true, ["how-does-a-valuation-work", "can-i-export-a-report", "what-does-it-cost", "can-i-try-it-first"]],
];

export function startersFor(pathname: string): readonly Topic[] {
  const [, ids] = STARTERS.find(([fits]) => fits(pathname)) ?? STARTERS[STARTERS.length - 1];
  return ids.flatMap((id) => topicOf(id) ?? []);
}
