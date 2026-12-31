/**
 * lib/buyerActivity.ts
 *
 * What buyers did about one listing, as the agency recorded it: inquiries,
 * showings and offers, each with its day. Only what somebody entered is here,
 * so "nothing recorded" is never said as "nobody came". An agent can confirm a
 * quiet week, and only then is it one.
 */

import { amount, asRecord, asText, isDay, isMoment, oneOf, price, readList, tidy } from "./readParts";

export const ACTIVITY_KINDS = { inquiry: "Inquiry", showing: "Showing", offer: "Offer" } as const;
export type ActivityKind = keyof typeof ACTIVITY_KINDS;
export const ACTIVITY_KIND_KEYS = Object.keys(ACTIVITY_KINDS) as ActivityKind[];
export const ACTIVITY_PLURALS: Record<ActivityKind, string> = { inquiry: "Inquiries", showing: "Showings", offer: "Offers" };

export const OFFER_STATUSES = { open: "Open", accepted: "Accepted", declined: "Declined", withdrawn: "Withdrawn" } as const;
export type OfferStatus = keyof typeof OFFER_STATUSES;
export const OFFER_STATUS_KEYS = Object.keys(OFFER_STATUSES) as OfferStatus[];

export const MAX_ACTIVITY = 300;
export const MAX_ACTIVITY_NOTE_LENGTH = 300;
/** The week a quiet listing and a seller update look back on. */
export const WEEK_DAYS = 7;

export interface BuyerActivity {
  id: string;
  kind: ActivityKind;
  /** YYYY-MM-DD, the day it happened. */
  on: string;
  /** The moment it was entered, so two showings on one day stay two. */
  recordedAt: string;
  /** For the agency only: feedback after a showing, or the terms of an offer. */
  note: string;
  /** The buyer, when they are a client. */
  clientId?: string;
  /** The lead it was taken from. */
  leadId?: string;
  /** What was offered; left out when it was not entered. */
  amount?: number;
  /** Always there for an offer, never for the rest. */
  status?: OfferStatus;
  /** The day an open offer has to be answered. */
  answerBy?: string;
}

function readActivity(raw: unknown): BuyerActivity | null {
  const r = asRecord(raw);
  const kind = oneOf(ACTIVITY_KIND_KEYS, r.kind);
  if (typeof r.id !== "string" || r.id === "" || kind === null || !isDay(r.on)) return null;
  const isOffer = kind === "offer";
  const offered = isOffer ? price(r.amount) : null;
  return {
    id: r.id, kind, on: r.on, recordedAt: isMoment(r.recordedAt) ? r.recordedAt : `${r.on}T12:00:00.000Z`, note: tidy(asText(r.note), MAX_ACTIVITY_NOTE_LENGTH),
    ...(asText(r.clientId) !== "" && { clientId: asText(r.clientId) }),
    ...(asText(r.leadId) !== "" && { leadId: asText(r.leadId) }),
    ...(offered !== null && { amount: offered }),
    ...(isOffer && { status: oneOf(OFFER_STATUS_KEYS, r.status) ?? "open" }),
    ...(isOffer && isDay(r.answerBy) && { answerBy: r.answerBy }),
  };
}

export const parseActivity = (raw: unknown): BuyerActivity[] => readList(raw, readActivity, MAX_ACTIVITY);

/** The newest first; of one day, the one entered last. */
export const sortActivity = (activity: readonly BuyerActivity[]): BuyerActivity[] =>
  [...activity].sort((a, b) => b.on.localeCompare(a.on) || b.recordedAt.localeCompare(a.recordedAt));

export type ActivityCounts = Record<ActivityKind, number>;

/** How many of each kind happened from one day to another, both included. */
export function activityCounts(activity: readonly BuyerActivity[], from: string, to: string): ActivityCounts {
  const within = activity.filter(({ on }) => on >= from && on <= to);
  const count = (kind: ActivityKind): number => within.filter((entry) => entry.kind === kind).length;
  return { inquiry: count("inquiry"), showing: count("showing"), offer: count("offer") };
}

export const openOffers = (activity: readonly BuyerActivity[]): BuyerActivity[] => activity.filter(({ kind, status }) => kind === "offer" && status === "open");
/** The most that is on the table; null while no open offer has an amount. */
export const highestOpenOffer = (activity: readonly BuyerActivity[]): number | null =>
  openOffers(activity).reduce<number | null>((most, { amount: offered }) => (offered === undefined || (most !== null && most >= offered) ? most : offered), null);

/** One seller update as it was prepared, with the figures that stood on it: records and files change afterwards. */
export interface SellerUpdate {
  id: string;
  /** The day it was prepared. Whether it was sent is not known here. */
  on: string;
  from: string;
  to: string;
  /** The agent's words to the seller. */
  note: string;
  steps: string[];
  listPrice: number | null;
  /** The day it went on the market and what it was first listed for, as they stood then. Left out when not known. */
  listedOn?: string;
  originalPrice?: number;
  daysOnMarket: number | null;
  /** The local typical days it was set against, and what those rest on. */
  typicalDays: number | null;
  typicalBasis: string;
  /** In the week; null when nothing was recorded and no quiet week was confirmed. */
  week: ActivityCounts | null;
  sinceListed: ActivityCounts | null;
  /** Competing homes for sale in the agency's files, how many had their price lowered, and the day of the newest file. Null without a file. */
  competing: { count: number; reduced: number; asOf: string } | null;
}

export const MAX_SELLER_UPDATES = 60;
export const MAX_UPDATE_NOTE_LENGTH = 1000;
export const MAX_UPDATE_STEPS = 6;
export const MAX_UPDATE_STEP_LENGTH = 140;
const MAX_COUNT = 100_000;

function readCounts(raw: unknown): ActivityCounts | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = asRecord(raw);
  const [inquiry, showing, offer] = [amount(r.inquiry, MAX_COUNT), amount(r.showing, MAX_COUNT), amount(r.offer, MAX_COUNT)];
  return inquiry === null || showing === null || offer === null ? null : { inquiry, showing, offer };
}

function readUpdate(raw: unknown): SellerUpdate | null {
  const r = asRecord(raw);
  if (typeof r.id !== "string" || r.id === "" || !isDay(r.on) || !isDay(r.from) || !isDay(r.to)) return null;
  const c = asRecord(r.competing);
  const [count, reduced] = [amount(c.count, MAX_COUNT), amount(c.reduced, MAX_COUNT)];
  const originalPrice = price(r.originalPrice);
  return {
    id: r.id, on: r.on, from: r.from, to: r.to,
    note: asText(r.note).trim().slice(0, MAX_UPDATE_NOTE_LENGTH),
    steps: Array.isArray(r.steps) ? r.steps.map((step) => tidy(asText(step), MAX_UPDATE_STEP_LENGTH)).filter((step) => step !== "").slice(0, MAX_UPDATE_STEPS) : [],
    listPrice: price(r.listPrice), ...(isDay(r.listedOn) && { listedOn: r.listedOn }), ...(originalPrice !== null && { originalPrice }), daysOnMarket: amount(r.daysOnMarket, MAX_COUNT), typicalDays: amount(r.typicalDays, MAX_COUNT), typicalBasis: tidy(asText(r.typicalBasis), 300),
    week: readCounts(r.week), sinceListed: readCounts(r.sinceListed),
    competing: count !== null && reduced !== null && isDay(c.asOf) ? { count, reduced, asOf: c.asOf } : null,
  };
}

export const parseSellerUpdates = (raw: unknown): SellerUpdate[] => readList(raw, readUpdate, MAX_SELLER_UPDATES);
