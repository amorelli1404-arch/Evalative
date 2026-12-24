/**
 * lib/fieldTerms.ts
 *
 * Which inputs carry a word a first-time reader may not know, the glossary
 * entry that explains it (lib/glossary.ts), and the question the help mark
 * beside the field is read out as. A field listed here has its explanation
 * one press away, so the text under it stays short.
 */

import type { AssumptionKey } from "./assumptionStorage";
import type { GlossaryTerm } from "./glossary";

export interface FieldTerm {
  term: GlossaryTerm;
  /** The name of the help mark, e.g. "What is home price growth?". */
  question: string;
}

export const FIELD_TERMS: Partial<Record<AssumptionKey, FieldTerm>> = {
  holdingYears: { term: "holdingPeriod", question: "What is the expected time in the home?" },
  annualAppreciationPercent: { term: "appreciation", question: "What is home price growth?" },
  closingCostPercent: { term: "closingCosts", question: "What are closing costs?" },
  sellingCostPercent: { term: "sellingCosts", question: "What are selling costs?" },
  vacancyPercent: { term: "vacancyAllowance", question: "What are empty months?" },
};
