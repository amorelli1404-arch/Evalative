/**
 * lib/agencyAssistant/drafts.ts
 *
 * First versions of messages to clients, and answers as a text to edit.
 *
 * A message says only what is on record and may be passed on. What only the
 * agent knows stands in square brackets, and a message with one left cannot be
 * approved. Estimates, private notes and other people's market data are never
 * put into a message; they are shown beside it instead.
 */

import type { Lead } from "../api/leads";
import { daysText } from "../daysText";
import { LISTING_STAGES, daysOnMarket } from "../listings";
import { greetingName } from "../pastClientMessage";
import { pricesSince } from "../priceHistory";
import { clientOf, day, money, propertyOf, titleOf, type AssistantRecords } from "./context";
import { priceReviews } from "./answers";
import { BASIS_LABELS, sourcesOf, type Answer, type Fact, type MessageAbout } from "./types";

export interface MessageDraft {
  /** The record it belongs to, which also names the kept draft. */
  ownerId: string;
  title: string;
  to: { name: string; email: string };
  subject: string;
  body: string;
  /** What the message rests on, and what was left out of it on purpose. */
  basis: Fact[];
  /** Why nothing may be sent, or null. */
  blocked: string | null;
  /** The client to mark as contacted afterwards. */
  clientId: string | null;
}

export const MAX_SUBJECT = 150;
/** Mail programs cut a longer one off when it is handed to them. */
export const MAX_BODY = 1200;

const PLACEHOLDER = /\[[^\]\n]+\]/g;
/** What the agent still has to fill in. */
export const openPlaces = (text: string): string[] => Array.from(new Set(text.match(PLACEHOLDER) ?? []));

const NO_CONTACT = "This client asked not to be contacted. Change that on the client's page before you write to them.";
const closing = (sender: string): string => ["Best regards,", sender === "" ? "[Your name]" : sender].join("\n");
const letter = (name: string, paragraphs: readonly string[], sender: string): string => [`Hi ${name === "" ? "[Name]" : greetingName(name)},`, ...paragraphs, closing(sender)].join("\n\n").slice(0, MAX_BODY);

function sellerUpdate(records: AssistantRecords, listingId: string, sender: string): MessageDraft | null {
  const listing = records.listings.find(({ id }) => id === listingId);
  if (listing === undefined) return null;
  const client = clientOf(records, listing.clientId);
  const title = titleOf(records, listing.propertyId);
  const hasTitle = propertyOf(records, listing.propertyId) !== null;
  const home = hasTitle ? title : "[the address]";
  const days = listing.stage === "active" ? daysOnMarket(listing, records.today) : null;
  const changes = pricesSince(listing.priceHistory ?? [], listing.listedOn).filter(({ on }) => on !== null);
  const status = {
    lead: `I am preparing the next steps for ${home}.`, appointment: listing.appointmentOn === null || listing.appointmentOn < records.today ? `I am preparing the next steps for ${home}.` : `We are meeting about ${home} on ${day(listing.appointmentOn)}.`,
    signed: `The listing agreement for ${home} is signed${listing.signedOn === null ? "" : `, as of ${day(listing.signedOn)}`}, and we are getting ready for the market.`,
    active: `${home} has been on the market ${days === null ? "since [the date]" : `for ${daysText(days)}`}${listing.listPrice === null ? "" : ` at ${money(listing.listPrice)}`}.`,
    under_contract: `${home} is under contract${listing.closesOn === null ? "" : `, with the closing planned for ${day(listing.closesOn)}`}.`, closed: `The sale of ${home} has closed.`,
  }[listing.stage];
  const review = priceReviews(records).items.find(({ id }) => id === listingId);
  return {
    ownerId: listing.id, title: `Seller update for ${title}`, to: { name: client?.name ?? "", email: client?.email ?? "" }, clientId: client?.id ?? null, blocked: client?.doNotContact ? NO_CONTACT : null,
    subject: `Update on ${hasTitle ? title : "your home"}`.slice(0, MAX_SUBJECT),
    body: letter(client?.name ?? "", [
      `Here is a short update. ${status}`,
      ...(listing.stage === "active" ? ["Since my last update: [showings and feedback]."] : []),
      ...(review === undefined ? [] : ["I would like to go over the price with you, together with the recent sales nearby."]),
      listing.stage === "closed" ? "Thank you for your trust. If anything comes up, just reply to this message." : "What happens next: [your next step]. Is there a good time this week to talk?",
    ], sender),
    basis: [
      { label: "Stage", value: LISTING_STAGES[listing.stage], basis: "recorded", source: "Your listing" },
      ...(listing.listPrice === null ? [] : [{ label: "List price", value: money(listing.listPrice), basis: "recorded" as const, source: "Your listing" }]),
      ...changes.slice(-1).map(({ on, price }) => ({ label: "Last saved price", value: `${money(price)}, ${day(on as string)}`, basis: "recorded" as const, source: "Price history" })),
      ...(listing.nextTask === "" ? [] : [{ label: "Next task, not in the message", value: listing.nextTask, basis: "recorded" as const, source: "Your listing" }]),
      ...(review?.facts.filter(({ label }) => label !== "List price").map((fact) => (fact.label === "Days on market" ? fact : { ...fact, label: `${fact.label}, not in the message` })) ?? []),
    ],
  };
}

function clientFollowUp(records: AssistantRecords, clientId: string, sender: string): MessageDraft | null {
  const client = clientOf(records, clientId);
  if (client === null) return null;
  const [home] = client.propertyIds.map((id) => propertyOf(records, id)?.title).filter((title): title is string => title !== undefined);
  const about = {
    sell: home === undefined ? "about the sale of your home" : `about the sale of ${home}`, buy: "about your home search", invest: "about the properties you are looking at", rent: home === undefined ? "about renting out your property" : `about renting out ${home}`,
    renovate: home === undefined ? "about the work on your home" : `about the work on ${home}`, refinance: "", unsure: "",
  }[client.goal];
  return {
    ownerId: client.id, title: `Follow-up to ${client.name}`, to: { name: client.name, email: client.email }, clientId: client.id, blocked: client.doNotContact ? NO_CONTACT : null,
    subject: client.stage === "closed" || about === "" ? "Checking in" : "Following up",
    body: letter(client.name, client.stage === "closed" || about === "" ? ["I wanted to check in and see whether there is anything I can help with.", "Just reply to this message, or call me any time."] : [`I am following up ${about}. [What you want to tell or ask them].`, "Is there a good time this week to talk?"], sender),
    basis: [
      ...(client.nextStep === "" ? [] : [{ label: "Next step, not in the message", value: `${client.nextStep}${client.nextStepOn === null ? "" : `, by ${day(client.nextStepOn)}`}`, basis: "recorded" as const, source: "Client record" }]),
      ...(client.contactedOn ? [{ label: "Last contact", value: day(client.contactedOn), basis: "recorded" as const, source: "Client record" }] : []),
    ],
  };
}

function leadReply(leads: readonly Lead[] | null, leadId: string, sender: string): MessageDraft | null {
  const lead = leads?.find(({ id }) => id === leadId);
  if (lead === undefined) return null;
  const said = lead.messages.slice(-1)[0]?.message ?? null;
  return {
    ownerId: lead.id, title: `Reply to ${lead.name}`, to: { name: lead.name, email: lead.email ?? "" }, clientId: null, blocked: null, subject: "Thank you for getting in touch",
    body: letter(lead.name, [`Thank you for getting in touch${lead.property_address === null ? "" : ` about ${lead.property_address.split(",")[0]}`}. I would be glad to help.`, "[Your answer to their message]", "When is a good time to talk?"], sender),
    basis: [...(said === null ? [] : [{ label: "Their message", value: said, basis: "recorded" as const, source: "Written by the lead" }]), ...(lead.phone === null ? [] : [{ label: "Phone", value: lead.phone, basis: "recorded" as const, source: "Your leads" }])],
  };
}

export function messageDraft(records: AssistantRecords, about: MessageAbout, sender: string): MessageDraft | null {
  if (about.kind === "seller") return sellerUpdate(records, about.listingId, sender);
  if (about.kind === "client") return clientFollowUp(records, about.clientId, sender);
  return leadReply(records.leads, about.leadId, sender);
}

/** An answer as plain text to edit, with what is an estimate and what is missing still marked. */
export function answerText(answer: Answer): string {
  const { title, summary, asOf, items, missing, notes } = answer;
  const sources = sourcesOf(answer);
  const list = (heading: string, lines: readonly string[]): string[] => (lines.length === 0 ? [] : [[heading, ...lines.map((line) => `- ${line}`)].join("\n")]);
  return [
    title, `As of ${day(asOf)}`, summary,
    ...items.map((item) => [`${item.title}${item.detail === "" ? "" : `\n${item.detail}`}`, ...item.facts.map(({ label, value, basis }) => `- ${label}: ${value}${basis === "estimate" ? ` (${BASIS_LABELS.estimate.toLowerCase()})` : ""}`), ...(item.missing.length === 0 ? [] : [`- Missing: ${item.missing.join("; ")}`])].join("\n")),
    ...list("Missing", missing), ...list("Notes", notes), ...list("Sources", sources),
  ].join("\n\n");
}
