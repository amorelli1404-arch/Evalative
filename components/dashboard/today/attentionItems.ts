/**
 * components/dashboard/today/attentionItems.ts
 *
 * What needs the agent today, from the records as they are: next steps, tasks
 * and follow-ups that are due, active listings that have been on the market
 * longer than is typical nearby, and listing presentations that are still in
 * draft or out of date.
 * A listing that cannot be checked is named apart from these: a missing
 * figure is not a problem with the listing.
 */

import type { Client, ClientRow } from "../../../lib/clients";
import { dueState, type DueState, type FollowUp } from "../../../lib/followUps";
import { isOpenListing, priceReview, type Listing, type TypicalDays } from "../../../lib/listings";
import { valuationForListing } from "../../../lib/presentedValuation";
import type { PropertyRecord } from "../../../lib/propertyRecords";
import type { Valuation } from "../../../lib/valuations";

export const NO_PROPERTY = "Property not available";
const NO_CLIENT = "No client linked";
/** The date sorts after every real one. */
const NO_DAY = "9999";

/** A row that opens its client, its listing or its presentation. */
export interface OpenableItem {
  kind: "client" | "listing" | "presentation";
  id: string;
  /** What sort of thing it is. */
  label: string;
  title: string;
  /** The client, the property and the figures behind it, one line each. */
  details: string[];
  flag: string;
  tone: "negative" | "warning" | "neutral";
}

/** The agent's own follow-up, which is finished where it stands. */
export interface FollowUpItem {
  kind: "followUp";
  id: string;
  item: FollowUp;
  due: DueState;
}

export type AttentionItem = OpenableItem | FollowUpItem;

export interface AttentionInput {
  rows: readonly ClientRow[];
  clients: readonly Client[];
  listings: readonly Listing[];
  valuations: readonly Valuation[];
  followUps: readonly FollowUp[];
  recordOf: (propertyId: string | null) => PropertyRecord | null;
  typicalOf: (listing: Listing) => TypicalDays | null;
  /** The day on the market from which a listing is marked (lib/opportunitySettings.ts). */
  staleAfterDays: number;
  /** In place of a client who is named and not on the list, where a colleague may have them. */
  missingClient?: string;
  today: string;
}

export interface AttentionList {
  items: AttentionItem[];
  /** Addresses of active listings without the figures to check them. */
  unchecked: string[];
}

export const isDue = (due: DueState | null): due is DueState => due !== null && due.tone !== "later";

const dayCount = (days: number): string => `${days.toLocaleString("en-US", { maximumFractionDigits: 1 })} ${days === 1 ? "day" : "days"}`;
const present = (parts: readonly (string | null | undefined)[]): string[] => parts.filter((part): part is string => Boolean(part));

const namesOf = (clients: readonly Client[]): ReadonlyMap<string | null, string> => new Map(clients.map(({ id, name }) => [id, name]));

/** The valuations that can be about each property: as they are now, or as they were approved. */
function valuationsByProperty(valuations: readonly Valuation[]): ReadonlyMap<string | null, Valuation[]> {
  const byProperty = new Map<string | null, Valuation[]>();
  valuations.forEach((valuation) => {
    new Set([valuation.propertyId, valuation.approval?.content.propertyId ?? valuation.propertyId]).forEach((id) => {
      // Added to in place: a copy for each of thousands without a property would take long.
      const known = byProperty.get(id);
      if (known === undefined) byProperty.set(id, [valuation]);
      else known.push(valuation);
    });
  });
  return byProperty;
}

/** Clients' next steps, the listings' tasks and the agent's own follow-ups together, the one due longest first: all that has a date. */
export function dueItems({ rows, listings, clients, followUps, recordOf, today }: AttentionInput): AttentionItem[] {
  const names = namesOf(clients);
  const steps = rows.flatMap(({ client, homes, due }) => {
    if (!isDue(due)) return [];
    const item: OpenableItem = {
      kind: "client", id: client.id, label: "Client next step", title: client.nextStep,
      details: present([[client.name, ...homes.map((home) => home.title)].join(" \u00b7 ")]),
      flag: due.label, tone: due.tone === "overdue" ? "negative" : "warning",
    };
    return [{ day: client.nextStepOn ?? NO_DAY, item: item as AttentionItem }];
  });
  const tasks = listings.flatMap((listing) => {
    const due = dueState({ dueOn: listing.nextTaskOn, isDone: false }, today);
    if (!isDue(due)) return [];
    const item: OpenableItem = {
      kind: "listing", id: listing.id, label: "Listing task", title: listing.nextTask,
      details: present([[recordOf(listing.propertyId)?.title ?? NO_PROPERTY, names.get(listing.clientId)].filter(Boolean).join(" \u00b7 ")]),
      flag: due.label, tone: due.tone === "overdue" ? "negative" : "warning",
    };
    return [{ day: listing.nextTaskOn ?? NO_DAY, item: item as AttentionItem }];
  });
  const own = followUps.flatMap((followUp) => {
    const due = dueState(followUp, today);
    if (followUp.isDone || !isDue(due)) return [];
    const item: AttentionItem = { kind: "followUp", id: followUp.id, item: followUp, due };
    return [{ day: followUp.dueOn ?? NO_DAY, item }];
  });
  return [...steps, ...tasks, ...own].sort((a, b) => a.day.localeCompare(b.day)).map(({ item }) => item);
}

export function attentionList(input: AttentionInput): AttentionList {
  const { clients, listings, valuations, recordOf, typicalOf, staleAfterDays, today, missingClient } = input;
  const titleOf = (listing: Listing) => recordOf(listing.propertyId)?.title ?? NO_PROPERTY;
  const names = namesOf(clients);
  const valuationsOf = valuationsByProperty(valuations);
  const clientOf = (listing: Listing) => names.get(listing.clientId) ?? (listing.clientId === null ? NO_CLIENT : missingClient ?? NO_CLIENT);
  const reviews = listings.map((listing) => ({ listing, review: priceReview(listing, typicalOf(listing), today, staleAfterDays) }));

  const toReview = reviews.flatMap(({ listing, review }): AttentionItem[] => (review.status !== "review" ? [] : [{
    kind: "listing", id: listing.id, label: "Listing to review", title: titleOf(listing),
    details: [clientOf(listing), `On the market ${dayCount(review.days)}. ${review.typical === null ? "The local typical is not known." : `Local typical: ${dayCount(review.typical.days)} (${review.typical.basis}).`}`],
    flag: review.isPastTypical ? "Past the local typical" : `${dayCount(staleAfterDays)} or more`, tone: "warning",
  }]));
  // A valued property is presented from its valuation, so that says how far the presentation is.
  const reports = listings.filter(isOpenListing).flatMap((listing): AttentionItem[] => {
    const state = valuationForListing(valuationsOf.get(listing.propertyId) ?? [], listing)?.status.kind ?? listing.presentation;
    const item = { kind: "presentation" as const, id: listing.id, title: titleOf(listing), details: [clientOf(listing), "Listing presentation"] };
    if (state === "outdated") return [{ ...item, label: "Report out of date", details: [clientOf(listing), "The valuation was changed after you approved it."], flag: "Out of date", tone: "warning" }];
    return state === "draft" ? [{ ...item, label: "Report in draft", flag: "Draft", tone: "neutral" }] : [];
  });
  return {
    items: [...dueItems(input), ...toReview, ...reports],
    unchecked: reviews.filter(({ review }) => review.status === "missing").map(({ listing }) => titleOf(listing)),
  };
}
