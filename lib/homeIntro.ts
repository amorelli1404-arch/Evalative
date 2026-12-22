/**
 * lib/homeIntro.ts
 *
 * The introduction at the top of the dashboard: one sentence counted from
 * the homes that are really listed and the changes really recorded since
 * the last visit. It also keeps when that visit was, in this browser.
 */

import type { FeedKind, UpdateEntry } from "./intelligenceFeed";
import type { PropertyRecord } from "./propertyRecords";
import { formatAsOf } from "./sourceMeta";

export interface HomeVisit {
  /** When the visit before this one ended; null on the first. */
  previousAt: string | null;
  lastSeenAt: string;
}

/** Coming back to the dashboard sooner than this is still the same visit. */
export const VISIT_GAP_MS = 30 * 60 * 1000;

export const homeVisitKey = (accountId: string | null): string => `evalative.home.visit.v1:${encodeURIComponent(accountId ?? "guest")}`;

const isDate = (value: unknown): value is string => typeof value === "string" && !Number.isNaN(Date.parse(value));

export function parseVisit(raw: string | null): HomeVisit | null {
  try {
    const stored: unknown = JSON.parse(raw ?? "null");
    if (typeof stored !== "object" || stored === null) return null;
    const { previousAt, lastSeenAt } = stored as Record<string, unknown>;
    return isDate(lastSeenAt) ? { previousAt: isDate(previousAt) ? previousAt : null, lastSeenAt } : null;
  } catch {
    return null;
  }
}

export function continueVisit(stored: HomeVisit | null, now: Date): HomeVisit {
  const lastSeenAt = now.toISOString();
  if (stored === null) return { previousAt: null, lastSeenAt };
  const isNewVisit = now.getTime() - Date.parse(stored.lastSeenAt) > VISIT_GAP_MS;
  return { previousAt: isNewVisit ? stored.lastSeenAt : stored.previousAt, lastSeenAt };
}

/** Reads the last visit and notes this one. With storage blocked there is no earlier visit to speak of. */
export function recordVisitNow(store: Pick<Storage, "getItem" | "setItem">, accountId: string | null, now: Date): HomeVisit {
  try {
    const visit = continueVisit(parseVisit(store.getItem(homeVisitKey(accountId))), now);
    store.setItem(homeVisitKey(accountId), JSON.stringify(visit));
    return visit;
  } catch {
    return continueVisit(null, now);
  }
}

/** Work the user saved is theirs already, so only these count as news. */
const NEWS_KINDS: readonly FeedKind[] = ["value", "rent", "market"];

/** Changes dated after the last visit. Undated ones cannot be called new. */
export function countNewSince(entries: readonly UpdateEntry[], previousAt: string | null): number {
  if (previousAt === null) return 0;
  const since = Date.parse(previousAt);
  return entries.filter((entry) => (entry.type === "notification" || NEWS_KINDS.includes(entry.item.kind)) && entry.asOf !== null && Date.parse(entry.asOf) > since).length;
}

export interface IntroInput {
  records: readonly Pick<PropertyRecord, "title">[];
  /** The account's list could not be read, so the count may be short. */
  isAccountUnavailable: boolean;
  newCount: number;
  previousAt: string | null;
}

export function homeIntro({ records, isAccountUnavailable, newCount, previousAt }: IntroInput): string {
  if (isAccountUnavailable) return records.length === 0 ? "Your account\u2019s properties could not be loaded, so none are listed." : "Only the properties kept in this browser are listed, because your account\u2019s could not be loaded.";
  if (records.length === 0) return "Add your first property and this page fills with figures about it.";
  const homes = records.length === 1 ? `You have one property here, ${records[0].title}` : `You have ${records.length} properties here`;
  const since = formatAsOf(previousAt);
  if (newCount < 1 || !since) return `${homes}.`;
  return `${homes}, with ${newCount} ${newCount === 1 ? "change" : "changes"} recorded since your last visit on ${since}.`;
}
