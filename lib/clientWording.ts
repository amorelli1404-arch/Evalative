/**
 * lib/clientWording.ts
 *
 * The decisions (lib/decisions.ts, lib/decisionInsight.ts) said to an agent
 * about their client. The engine speaks to the person who faces the decision,
 * and the public tour shows it that way, so only the words are changed here,
 * for the dashboard: every figure is passed on as it is.
 */

import type { DecisionInsight } from "./decisionInsight";
import type { DecisionId, DecisionReady, DecisionReport } from "./decisions";

/** What each decision is called in the dashboard, and the question as the agent would ask it. */
export const CLIENT_DECISIONS: Record<DecisionId, { title: string; question: string }> = {
  rent_vs_buy: { title: "Buy or keep renting", question: "Should your client buy this property or keep renting?" },
  sell_vs_rent: { title: "Sell or rent out", question: "Should your client sell or rent it out?" },
  renovate_vs_sell: { title: "Renovate or sell as-is", question: "Should your client renovate first or sell as-is?" },
  refinance: { title: "Refinance or keep the mortgage", question: "Should your client refinance or keep the current mortgage?" },
};

/**
 * Applied in this order: whole sentences first, then the longer phrases, then
 * single words. A sentence without a rule stays as the engine wrote it.
 */
const CLIENT_REWORDED: readonly (readonly [RegExp, string])[] = [
  // What to check: the reader is the local agent, and the papers are the client's.
  [/Ask a local agent how much home prices nearby rise in an average year\./g, "Check how much prices in this area have risen in an average year."],
  [/Look at your lease or your last payment for the rent you pay now\./g, "Ask your client for the lease or last payment that shows the rent they pay now."],
  [/Look up what similar homes nearby sold for lately, so you know what this one is worth\./g, "Check recent comparable sales to see what this property is worth."],
  [/Then enter the price you would pay here\./g, "Then enter the price your client would pay here."],
  [/Ask a local agent what the home would sell for today\./g, "Check recent comparable sales for what the property would sell for today."],
  [/Settle how long you would realistically keep the home\./g, "Ask your client how long they would realistically keep the property."],
  [/Look up the interest rate on your latest mortgage statement\./g, "Ask your client for the interest rate on their latest mortgage statement."],
  [/Ask a local agent what the home would sell for with the work done, and without it\./g, "Compare recent sales of updated properties nearby with sales of similar ones that were not."],
  [/Ask two lenders for/g, "Have your client ask two lenders for"],
  [/the rate you are offered here/g, "the rate they are offered here"],
  [/the one you would accept here/g, "the one your client would accept here"],
  // The answer, its reasons and its risks.
  [/what your money could earn if you kept renting/g, "what the money could earn if your client kept renting"],
  [/what your money could earn elsewhere/g, "what the money could earn elsewhere"],
  [/the loan you repay\b/g, "the loan repaid"],
  [/with the money you keep invested/g, "with the money kept invested"],
  [/What you pay over/g, "What your client pays over"],
  [/what you would still owe\b/g, "what would still be owed"],
  [/you would still owe money/g, "your client would still owe money"],
  [/would leave you\b/g, "would leave your client"],
  [/the home costs you\b/g, "the property costs your client"],
  [/while you hold it/g, "while they hold it"],
  [/If you keep renting,/g, "If your client keeps renting,"],
  [/If you move before/g, "If your client moves before"],
  [/If you sell or refinance again before/g, "If your client sells or refinances again before"],
  [/(years?) you have left/g, "$1 left"],
  [/than what you pay now/g, "than the payment now"],
  [/with your current one/g, "with the current one"],
  [/keeping your mortgage/g, "keeping the current mortgage"],
  [/You sell or move after/g, "Your client sells or moves after"],
  [/You keep (the home|them)/g, "Your client keeps $1"],
  [/How long you keep/g, "How long your client keeps"],
  [/Your loan's/g, "The loan's"],
  [/Enter your own to count them\./g, "Enter the real figure to count them."],
  // What is still missing.
  [/How many years you plan to hold/g, "How many years your client plans to hold"],
  [/How long you plan to keep/g, "How long your client plans to keep"],
  [/What you still owe on/g, "What is still owed on"],
  [/Your current interest rate/g, "The current interest rate"],
];

/** "Home price growth" and "home prices" are what the trade calls them too. */
const PROPERTY_REWORDED: readonly (readonly [RegExp, string])[] = [
  [/\bHome value\b/g, "Property value"],
  [/\bhomes\b/g, "properties"],
  [/\bhome\b(?! price)/g, "property"],
];

const reword = (text: string, rules: readonly (readonly [RegExp, string])[]): string => rules.reduce((said, [from, to]) => said.replace(from, to), text);

/** One sentence of a decision, said about the client. Numbers are never touched. */
export const forClient = (text: string): string => reword(reword(text, CLIENT_REWORDED), PROPERTY_REWORDED);

/** The same sentence on paper. The client reads it there, so "you" stays and only the home becomes the property. */
export const forClientPaper = (text: string): string => reword(text, PROPERTY_REWORDED);

const each = (lines: readonly string[]): string[] => lines.map(forClient);

/** The same report with its words changed. Keys, options and every figure stay as they were worked out. */
export function clientReport(report: DecisionReport): DecisionReport {
  const header = CLIENT_DECISIONS[report.id];
  if (report.status !== "ok") return { ...report, ...header, missing: each(report.missing) };
  return {
    ...report,
    ...header,
    explanation: forClient(report.explanation),
    breakEven: { ...report.breakEven, sentence: forClient(report.breakEven.sentence) },
    scenarios: report.scenarios.map((item) => ({ ...item, description: forClient(item.description) })),
    assumptions: each(report.assumptions),
    risks: each(report.risks),
  };
}

export function clientInsight(insight: DecisionInsight): DecisionInsight {
  return {
    ...insight,
    assumption: forClient(insight.assumption),
    dependence: forClient(insight.dependence),
    condition: insight.condition === null ? null : forClient(insight.condition),
    check: forClient(insight.check),
    nextStep: forClient(insight.nextStep),
    reason: forClient(insight.reason),
  };
}

/** The answer in a few words. Buying to live in is not the investment verdict, so it says which of the two it is (lib/answerWording.ts). */
export function clientAnswer({ id, recommendedKey, recommendation }: Pick<DecisionReady, "id" | "recommendedKey" | "recommendation">): string {
  return id === "rent_vs_buy" && recommendedKey === "buy" ? `${recommendation}, if your client plans to live there` : recommendation;
}

/**
 * The strings lib/affordability.ts writes, said about the client the check is
 * for. It speaks to the buyer: "Your yearly income", "You need $90,000".
 */
const AFFORDABILITY_REWORDED: readonly (readonly [RegExp, string])[] = [
  [/^Your yearly income/, "The client's yearly income"],
  [/^Your monthly debt/, "The client's monthly debt"],
  [/^The cash you have available/, "The cash the client has available"],
  [/^The home's price/, "The property's price"],
  [/you could go up to about/g, "the client could go up to about"],
  [/the cash you have for/g, "the cash available for"],
  [/of your income/g, "of the client's income"],
  [/plus your other debts/g, "plus the client's other debts"],
  [/your existing debts/g, "existing debts"],
  [/\bYou need (\S+) for the down payment and closing costs and have (\S+):/g, "The client needs $1 for the down payment and closing costs and has $2:"],
  [/^This home\b/, "This property"],
];

export const affordabilityForClient = (text: string): string => AFFORDABILITY_REWORDED.reduce((said, [from, to]) => said.replace(from, to), text);
