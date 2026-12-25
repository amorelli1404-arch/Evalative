import { influenceLine, rentVsBuyInsight, sellVsRentInsight, type DecisionInsight } from "./decisionInsight";
import { answerInWords } from "./answerWording";
import { decideRentVsBuy, decideSellVsRent, type DecisionId, type DecisionReport } from "./decisions";
import { DEFAULT_ASSUMPTIONS } from "./premiumTypes";

/**
 * lib/trust.ts
 *
 * What the site shows as proof: the words of real people once they have said
 * them and agreed to see them here, and worked examples on the sample home
 * until then (and beside them). The two never look alike.
 */

export type TestimonialSource = "homeowner" | "professional";

export interface Testimonial {
  /** Word for word as they wrote it. */
  quote: string;
  /** As they want to be named. */
  name: string;
  /** Their trade or town, e.g. "Broker, Tampa, Florida". */
  detail: string;
  source: TestimonialSource;
  /** The day they agreed in writing to have it published (YYYY-MM-DD). Without it nothing is shown. */
  permittedOn: string;
}

/**
 * Real words from real people only, each with their written permission on
 * file. Empty until there are some: the page then shows no such section.
 */
export const TESTIMONIALS: readonly Testimonial[] = [];

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Those that may be shown: complete, and with a day of permission on record. */
export function publishable(list: readonly Testimonial[]): Testimonial[] {
  return list.filter(
    ({ quote, name, detail, permittedOn }) => [quote, name, detail].every((text) => text.trim() !== "") && ISO_DAY.test(permittedOn),
  );
}

export interface DemonstrationCase {
  id: DecisionId;
  question: string;
  /** e.g. "Buy". */
  answer: string;
  /** e.g. "About $35,917 ahead over 7 years". */
  difference: string;
  /** What the answer rests on most, and where it turns. */
  dependence: string;
}

function toCase(report: DecisionReport, insight: DecisionInsight): DemonstrationCase[] {
  if (report.status !== "ok") return [];
  return [
    {
      id: report.id,
      question: report.question,
      answer: answerInWords(report),
      difference: `About $${Math.round(report.advantage).toLocaleString("en-US")} ahead ${report.horizon}`,
      dependence: `${influenceLine(insight)} ${insight.dependence}`,
    },
  ];
}

/**
 * Worked out by the dashboard's own formulas on its own sample home. Each link
 * opens on these very figures until the visitor changes one: the dashboard
 * keeps their changes in this browser, and the page says how to undo them.
 */
export const DEMONSTRATION_CASES: readonly DemonstrationCase[] = [
  ...toCase(decideRentVsBuy(DEFAULT_ASSUMPTIONS), rentVsBuyInsight(DEFAULT_ASSUMPTIONS)),
  ...toCase(decideSellVsRent(DEFAULT_ASSUMPTIONS), sellVsRentInsight(DEFAULT_ASSUMPTIONS)),
];
