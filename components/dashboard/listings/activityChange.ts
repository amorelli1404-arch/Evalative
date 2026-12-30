/** components/dashboard/listings/activityChange.ts: every change to the inquiries, showings and offers of a listing. */

import type { BuyerActivity } from "../../../lib/buyerActivity";
import type { Listing } from "../../../lib/listings";
import { weekUpTo } from "../../../lib/recordedActivity";
import type { ListingChange } from "./useListingDesk";

/** Adds an entry, or puts it in place of the one with its id. When it was entered and the lead it came from stay. Something in a week that was confirmed as quiet takes that back. */
export function withActivity({ activity = [], quietOn }: Pick<Listing, "activity" | "quietOn">, entry: BuyerActivity): ListingChange {
  const before = activity.find(({ id }) => id === entry.id);
  const kept: BuyerActivity = before === undefined ? entry : { ...entry, recordedAt: before.recordedAt, ...(before.leadId !== undefined && { leadId: before.leadId }) };
  const isInQuietWeek = quietOn !== undefined && entry.on <= quietOn && entry.on >= weekUpTo(quietOn).from;
  return {
    activity: before === undefined ? [...activity, kept] : activity.map((other) => (other.id === entry.id ? kept : other)),
    ...(isInQuietWeek && { quietOn: undefined }),
  };
}

export const withoutActivity = ({ activity = [] }: Pick<Listing, "activity">, id: string): ListingChange => ({ activity: activity.filter((entry) => entry.id !== id) });
