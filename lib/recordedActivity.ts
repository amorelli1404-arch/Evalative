/**
 * lib/recordedActivity.ts
 *
 * What the records can say about a listing's buyers over some days. Nothing
 * recorded is not the same as nobody came: only a week the agent confirmed as
 * quiet counts as one, and everything else without an entry stays unknown.
 */

import { ACTIVITY_KINDS, ACTIVITY_KIND_KEYS, ACTIVITY_PLURALS, WEEK_DAYS, activityCounts, type ActivityCounts, type ActivityKind } from "./buyerActivity";
import type { Lead } from "./api/leads";
import { localDay } from "./followUps";
import { homeOfAddress } from "./leads";
import type { Listing } from "./listings";
import { daysBefore, type PropertyAddress } from "./marketRecords";
import { isSameHome } from "./sameHome";

/** Two days, both included. */
export interface DayRange {
  from: string;
  to: string;
}

export const weekUpTo = (day: string): DayRange => ({ from: daysBefore(day, WEEK_DAYS - 1), to: day });

const NONE: ActivityCounts = { inquiry: 0, showing: 0, offer: 0 };
export const totalOf = (counts: ActivityCounts): number => ACTIVITY_KIND_KEYS.reduce((sum, kind) => sum + counts[kind], 0);

/** Null when nothing is recorded in those days and the agent did not confirm that they were quiet. All three are 0 only where the agent did. */
export function recordedCounts({ activity = [], quietOn }: Pick<Listing, "activity" | "quietOn">, { from, to }: DayRange): ActivityCounts | null {
  const counts = activityCounts(activity, from, to);
  if (totalOf(counts) > 0) return counts;
  return quietOn !== undefined && quietOn >= to && from >= weekUpTo(quietOn).from ? NONE : null;
}

/** Since the day it went on the market. Null without that day. */
export const countsSinceListed = (listing: Pick<Listing, "activity" | "quietOn" | "listedOn">, today: string): ActivityCounts | null =>
  (listing.listedOn === null || listing.listedOn > today ? null : recordedCounts(listing, { from: listing.listedOn, to: today }));

/** One figure in words: a kind without an entry was not recorded, unless the agent confirmed that there was none. */
export function countText(counts: ActivityCounts | null, kind: ActivityKind): string {
  if (counts === null) return "Nothing recorded";
  if (counts[kind] > 0) return counts[kind].toLocaleString("en-US");
  return totalOf(counts) === 0 ? "None" : "None recorded";
}

/** "2 inquiries, 3 showings, no offers recorded" */
export function countsText(counts: ActivityCounts): string {
  if (totalOf(counts) === 0) return "no inquiries, showings or offers";
  const name = (kind: ActivityKind): string => (counts[kind] === 1 ? ACTIVITY_KINDS[kind] : ACTIVITY_PLURALS[kind]).toLowerCase();
  return ACTIVITY_KIND_KEYS.map((kind) => (counts[kind] === 0 ? `no ${name(kind)} recorded` : `${counts[kind].toLocaleString("en-US")} ${name(kind)}`)).join(", ");
}

/** Somebody who wrote through the website about this home while it was for sale. */
export interface LeadInquiry {
  leadId: string;
  name: string;
  /** The day they wrote, on the reader's calendar. */
  on: string;
  /** The record key of the client they are, where they are one. */
  clientKey: string | null;
}

/** The first time a lead wrote about this home from `since` on. A later message can be about another home than the first, so each is read by itself. */
function writtenAbout(lead: Lead, home: PropertyAddress, since: string): string | null {
  const isAbout = (address: string | null): boolean => address !== null && address.trim() !== "" && isSameHome(homeOfAddress(address, lead.zip), home);
  const messages = lead.messages.length > 0 ? lead.messages.map(({ property_address: address, received_at: at }) => ({ address, at })) : [{ address: lead.property_address, at: lead.created_at }];
  const days = messages.flatMap(({ address, at }) => (isAbout(address) && !Number.isNaN(Date.parse(at)) ? [localDay(new Date(at))] : []));
  return days.filter((day) => day >= since).sort()[0] ?? null;
}

/**
 * Website leads that can be added as inquiries about a listed home, the newest
 * first. The seller's own messages are none, and one that was added already is
 * not offered again. Whether each really asked about the home is for the agent
 * to say.
 */
export function leadInquiries(leads: readonly Lead[], listing: Pick<Listing, "listedOn" | "activity" | "clientId">, home: PropertyAddress): LeadInquiry[] {
  const { listedOn, activity = [], clientId } = listing;
  if (listedOn === null) return [];
  const added = new Set(activity.map(({ leadId }) => leadId));
  const sellerKey = clientId === null ? null : encodeURIComponent(clientId);
  return leads
    .filter(({ id, status, client_key: key }) => status !== "spam" && !added.has(id) && (key === null || key !== sellerKey))
    .flatMap((lead): LeadInquiry[] => {
      const on = writtenAbout(lead, home, listedOn);
      return on === null ? [] : [{ leadId: lead.id, name: lead.name, on, clientKey: lead.client_key }];
    })
    .sort((a, b) => b.on.localeCompare(a.on) || a.name.localeCompare(b.name));
}
