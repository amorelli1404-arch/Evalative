/**
 * lib/agencyAssistant/ask.ts
 *
 * What a typed question asks for, and about which record. The words are
 * compared with ways to ask each question, as in the help window
 * (lib/assistant/match.ts); addresses and names are looked for among the
 * records the person can see. Nothing is sent anywhere for this.
 */

import { finderFor, tidy, type Askable } from "../assistant/match";
import { listingOfProperty } from "../listings";
import { sortValuations } from "../valuations";
import type { AssistantRecords } from "./context";
import { namesAddress } from "./buyers";
import type { MessageAbout, TopicKey } from "./types";

export type Needs = "home" | "valuation" | "listing" | "person" | null;

export interface AssistantTopic extends Askable {
  id: TopicKey;
  needs: Needs;
}

export const ASSISTANT_TOPICS: readonly AssistantTopic[] = [
  { id: "price_reviews", needs: null, question: "Which listings need a price review?", asks: ["which listings should drop the price", "stale listings", "listings on the market too long", "which prices should i review", "overpriced listings", "price reductions to discuss", "listing review", "which listings are sitting"] },
  { id: "brief", needs: "home", question: "Prepare a listing appointment brief", asks: ["prepare a brief for this address", "appointment brief", "get me ready for the listing appointment", "brief me on this property", "what do i need for the appointment", "prepare me for the meeting with the seller", "summarize this property", "listing appointment"] },
  { id: "buyers", needs: "home", question: "Which buyers match this property?", asks: ["matching buyers", "who would buy this home", "find buyers for this listing", "who asked about this home", "which clients are looking for a home like this", "interested buyers", "buyer match"] },
  { id: "market_week", needs: null, question: "What changed in my local market this week?", asks: ["market changes", "weekly market summary", "what is new in my market", "new sales this week", "market update", "local market summary", "price changes in my area", "what sold recently"] },
  { id: "leads", needs: null, question: "Which leads have not been followed up?", asks: ["unanswered leads", "who do i need to call back", "leads waiting", "leads without an answer", "overdue follow ups", "who have i not contacted", "missed leads", "which clients are overdue"] },
  { id: "performance", needs: null, question: "Compare our agency's performance this month with last month", asks: ["agency performance", "how are we doing this month", "this month against last month", "monthly performance summary", "how many listings did we win", "agency results", "performance summary"] },
  { id: "comparables", needs: "valuation", question: "Which comparable sales support this valuation?", asks: ["comps behind this valuation", "supporting comparables", "why is the value range like this", "evidence for the valuation", "which sales were used", "how strong are the comparables", "what supports this value"] },
  { id: "valuation_reviews", needs: null, question: "Which valuations need a review?", asks: ["old valuations", "valuations to refresh", "outdated valuations", "valuation reminders", "valuations waiting for approval", "draft valuations"] },
  { id: "opportunities", needs: null, question: "Which opportunities should I review?", asks: ["opportunity review", "what should i act on", "new opportunities", "expired listings to look at", "past clients to contact", "what should i do next"] },
  { id: "seller_update", needs: "listing", question: "Write a seller update", asks: ["draft a vendor update", "write an update for the seller", "vendor update", "email the seller about their listing", "update my client on their listing", "seller report email"] },
  { id: "follow_up", needs: "person", question: "Write a follow-up message", asks: ["draft a follow up", "write a message to this client", "email this client", "follow up email", "write to this lead", "message a client", "reply to this lead"] },
];

export const topicOf = (key: TopicKey): AssistantTopic => ASSISTANT_TOPICS.find(({ id }) => id === key) as AssistantTopic;

export interface AskedAbout {
  propertyId: string | null;
  valuationId: string | null;
  listingId: string | null;
  person: { kind: "client" | "lead"; id: string } | null;
}

export const ABOUT_NOTHING: AskedAbout = { propertyId: null, valuationId: null, listingId: null, person: null };

/** The records a property leads to: its open listing and the valuation changed last. */
export function aboutProperty({ listings, valuations }: Pick<AssistantRecords, "listings" | "valuations">, propertyId: string): AskedAbout {
  const listing = listingOfProperty(listings, propertyId);
  return { propertyId, listingId: listing?.id ?? null, valuationId: sortValuations(valuations).find((valuation) => valuation.propertyId === propertyId)?.id ?? null, person: listing?.clientId ? { kind: "client", id: listing.clientId } : null };
}

/** Which record a question names. Two that fit equally well are nobody's guess: then none is. */
export function namedIn(records: AssistantRecords, text: string): AskedAbout {
  const homes = records.properties.filter(({ title }) => namesAddress(text, title));
  const about = homes.length === 1 ? aboutProperty(records, homes[0].id) : ABOUT_NOTHING;
  const valued = homes.length > 0 ? [] : records.valuations.filter(({ property }) => namesAddress(text, property.address));
  const said = ` ${tidy(text)} `;
  const isNamed = ({ name }: { name: string }): boolean => tidy(name) !== "" && said.includes(` ${tidy(name)} `);
  const clients = records.clients.filter(isNamed);
  const leads = clients.length > 0 ? [] : (records.leads ?? []).filter(isNamed);
  const person = clients.length === 1 ? { kind: "client" as const, id: clients[0].id } : clients.length === 0 && leads.length === 1 ? { kind: "lead" as const, id: leads[0].id } : about.person;
  // "The brief for Jordan Avery": their only home is meant.
  const own = homes.length > 0 || clients.length !== 1 ? [] : records.properties.filter(({ id }) => clients[0].propertyIds.includes(id));
  if (own.length === 1) return { ...aboutProperty(records, own[0].id), person };
  return { ...about, ...(valued.length === 1 && { valuationId: valued[0].id, propertyId: valued[0].propertyId }), person };
}

/** One thing the Assistant is asked for: an answer, or a message to write. */
export type AssistantRequest = { kind: "answer"; topic: TopicKey; about: AskedAbout } | { kind: "message"; about: MessageAbout };

export interface Understood {
  topic: AssistantTopic | null;
  about: AskedAbout;
  /** Without an answer: what might be meant. */
  near: AssistantTopic[];
}

const finder = finderFor(ASSISTANT_TOPICS);

/** The names and addresses say which record, not which question, so they are taken out first. */
function withoutNames(records: AssistantRecords, text: string): string {
  const names = [...records.properties.map(({ title }) => title), ...records.valuations.map(({ property }) => property.address), ...records.clients.map(({ name }) => name), ...(records.leads ?? []).map(({ name }) => name)];
  return names.filter((name) => tidy(name) !== "").reduce((rest, name) => rest.replace(` ${tidy(name)} `, " this "), ` ${tidy(text)} `).trim();
}

export function understand(records: AssistantRecords, text: string): Understood {
  const { topic, near } = finder.find(withoutNames(records, text));
  return { topic, about: namedIn(records, text), near };
}
