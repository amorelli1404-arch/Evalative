/**
 * lib/opportunitySettings.ts
 *
 * What an agency can set about its opportunities: how long a past client is
 * left alone after a reminder, and from which day an active listing is marked
 * for a review of its price. One record for the whole agency, stored as a
 * list of one like the other small lists.
 */

import { amount, asRecord } from "./listings";

export const SETTINGS_NAME = "evalative.opportunitySettings.v1";
export const DEFAULT_CONTACT_EVERY_DAYS = 90;
export const DEFAULT_STALE_AFTER_DAYS = 21;
export const MAX_SETTING_DAYS = 3650;

const THE_ONE = "agency";

export interface OpportunitySettings {
  id: string;
  /** At most one reminder about a past client in this many days. */
  contactEveryDays: number;
  /** The day on the market from which an active listing is marked. */
  staleAfterDays: number;
  /** Days without an inquiry, showing or offer after which the marketing of an active listing is marked. Null until the agency sets it: there is no usual number. */
  quietAfterDays: number | null;
}

export const DEFAULT_SETTINGS: OpportunitySettings = { id: THE_ONE, contactEveryDays: DEFAULT_CONTACT_EVERY_DAYS, staleAfterDays: DEFAULT_STALE_AFTER_DAYS, quietAfterDays: null };

const days = <T extends number | null>(value: unknown, otherwise: T): number | T => {
  const read = amount(value, MAX_SETTING_DAYS, 1);
  return read !== null && Number.isInteger(read) ? read : otherwise;
};

export function parseSettings(raw: string | null): OpportunitySettings[] {
  try {
    const stored: unknown = JSON.parse(raw ?? "null");
    if (!Array.isArray(stored) || stored.length === 0) return [];
    const r = asRecord(stored[0]);
    return [{ id: THE_ONE, contactEveryDays: days(r.contactEveryDays, DEFAULT_CONTACT_EVERY_DAYS), staleAfterDays: days(r.staleAfterDays, DEFAULT_STALE_AFTER_DAYS), quietAfterDays: days(r.quietAfterDays, null) }];
  } catch {
    return [];
  }
}

/** What counts now: the agency's own, or the usual ones until it sets any. */
export const settingsOf = (list: readonly OpportunitySettings[]): OpportunitySettings => list[0] ?? DEFAULT_SETTINGS;

/** A field left empty goes back to the usual number, or to none. */
export function withSetting(list: readonly OpportunitySettings[], change: Partial<Record<"contactEveryDays" | "staleAfterDays" | "quietAfterDays", number | null>>): OpportunitySettings[] {
  const now = settingsOf(list);
  return parseSettings(JSON.stringify([{ ...now, ...change }]));
}
