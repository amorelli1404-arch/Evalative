/**
 * lib/agencyAssistant/types.ts
 *
 * What the Assistant answers with. Every line says what kind of statement it
 * is, where it comes from and which record it can be checked in; what nobody
 * entered is listed as missing and never filled in.
 */

import type { OpportunityTarget } from "../agencyOpportunities";
import type { WorkspaceViewKey } from "../workspaceNav";

/** `recorded`: entered by the agency, or in a file it imported. `calculated`: worked out from those alone. `estimate`: a judgment of value. */
export type Basis = "recorded" | "calculated" | "estimate";

export const BASIS_LABELS: Record<Basis, string> = { recorded: "On record", calculated: "Calculated", estimate: "Estimate" };
export const BASIS_MEANING: Record<Basis, string> = {
  recorded: "Your agency entered it, or it is in a file you imported. Evalative has not checked it.",
  calculated: "Worked out from what is on record.",
  estimate: "An opinion of value, not a fact.",
};

export interface Fact {
  label: string;
  value: string;
  basis: Basis;
  source: string;
}

/** The record a line can be checked in. */
export type AnswerTarget = OpportunityTarget | { kind: "lead"; id: string } | { kind: "view"; view: WorkspaceViewKey };

export interface ReminderStart {
  text: string;
  dueOn: string;
  propertyId: string | null;
}

export type MessageAbout = { kind: "seller"; listingId: string } | { kind: "client"; clientId: string } | { kind: "lead"; leadId: string };

export interface AnswerItem {
  id: string;
  title: string;
  /** One sentence: why it is here. */
  detail: string;
  facts: Fact[];
  /** What this item lacks. */
  missing: string[];
  target: AnswerTarget | null;
  reminder?: ReminderStart;
  message?: MessageAbout;
}

export const TOPIC_KEYS = ["price_reviews", "brief", "buyers", "market_week", "leads", "performance", "comparables", "valuation_reviews", "opportunities", "seller_update", "follow_up"] as const;
export type TopicKey = (typeof TOPIC_KEYS)[number];

export interface Answer {
  topic: TopicKey;
  title: string;
  /** The answer in a sentence or two. */
  summary: string;
  asOf: string;
  items: AnswerItem[];
  /** Missing for the answer as a whole. */
  missing: string[];
  /** How it was worked out, and what it does not say. */
  notes: string[];
}

export const sourcesOf = ({ items }: Pick<Answer, "items">): string[] => Array.from(new Set(items.flatMap(({ facts }) => facts.map(({ source }) => source)).filter((source) => source !== "")));
