/**
 * lib/profile.ts
 *
 * Whose workspace this is: the agent's name, and the property shown first
 * where several are listed. Kept in this browser, one record per account.
 * What is printed on reports is apart from it (lib/reportPersonalisation.ts).
 *
 * Stored data is external data: every field is checked on the way in and an
 * unusable one falls back to empty. Records from before hold more fields;
 * they are not read, and stay stored (overStored in lib/workspacePrefs.ts).
 */

export interface WorkspaceProfile {
  /** Null until the agent types one; the name on the account is used meanwhile. */
  preferredName: string | null;
  /** The property shown first. May name one since removed. */
  primaryPropertyId: string | null;
}

export const EMPTY_PROFILE: WorkspaceProfile = { preferredName: null, primaryPropertyId: null };

export const MAX_PREFERRED_NAME = 80;
const MAX_ID_LENGTH = 200;

/** Single spaces, trimmed and cut to length; null when nothing is left. */
export function tidyText(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  return value.replace(/\s+/g, " ").trim().slice(0, max).trim() || null;
}

export function parseProfile(raw: string | null): WorkspaceProfile {
  let stored: unknown;
  try {
    stored = JSON.parse(raw ?? "null");
  } catch {
    return EMPTY_PROFILE;
  }
  if (typeof stored !== "object" || stored === null || Array.isArray(stored)) return EMPTY_PROFILE;
  const { preferredName, primaryPropertyId } = stored as Record<string, unknown>;
  return { preferredName: tidyText(preferredName, MAX_PREFERRED_NAME), primaryPropertyId: tidyText(primaryPropertyId, MAX_ID_LENGTH) };
}

/** First and last name, as far as one can tell from outside. */
export const isFullName = (name: string | null): boolean => name !== null && name.includes(" ");

/**
 * The person's full name. A full name they typed comes first, then the full
 * name on the account, then whichever single name is known. Null when there
 * is none: the page then does without.
 */
export function displayName(profile: WorkspaceProfile, accountName: string | null | undefined): string | null {
  const account = tidyText(accountName, MAX_PREFERRED_NAME);
  if (isFullName(profile.preferredName)) return profile.preferredName;
  return isFullName(account) ? account : profile.preferredName ?? account;
}

/** "Good morning" from 5 to 12, "Good afternoon" to 18, "Good evening" otherwise. */
export function greeting(hour: number): string {
  const part = hour >= 5 && hour < 12 ? "morning" : hour >= 12 && hour < 18 ? "afternoon" : "evening";
  return `Good ${part}`;
}

/** The chosen property first, every other in the order given. */
export function primaryFirst<T extends { id: string }>(records: readonly T[], primaryId: string | null): T[] {
  const primary = records.find((record) => record.id === primaryId);
  return primary ? [primary, ...records.filter((record) => record !== primary)] : [...records];
}
