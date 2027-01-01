/**
 * lib/followUps.ts
 *
 * The agent's own reminders: a line of text, an optional due date and an
 * optional property. Kept in this browser; nothing is sent or scheduled, so
 * the screen must not promise a notification.
 */

import { shortDay } from "./daysText";
import { MAX_KEPT } from "./keptLimit";

export const FOLLOW_UPS_KEY = "evalative.workspace.followUps.v1";
/** One list per account. Without an account it is the browser's guest; a list under the plain name is from before (lib/agency/ownLists.ts). */
export const followUpsKey = (accountId: string | null): string => `${FOLLOW_UPS_KEY}:${encodeURIComponent(accountId ?? "guest")}`;
export const MAX_FOLLOW_UPS = MAX_KEPT;
export const MAX_FOLLOW_UP_LENGTH = 140;

export interface FollowUp {
  id: string;
  text: string;
  /** YYYY-MM-DD, a calendar day in the user's own time zone. */
  dueOn: string | null;
  propertyId: string | null;
  isDone: boolean;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const isDay = (value: unknown): value is string => typeof value === "string" && DAY.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
const tidy = (text: string): string => text.replace(/\s+/g, " ").trim().slice(0, MAX_FOLLOW_UP_LENGTH);

export function addFollowUp(list: readonly FollowUp[], input: { text: string; dueOn: string | null; propertyId: string | null }, id: string): FollowUp[] {
  const text = tidy(input.text);
  if (text === "" || list.length >= MAX_FOLLOW_UPS) return [...list];
  return [...list, { id, text, dueOn: isDay(input.dueOn) ? input.dueOn : null, propertyId: input.propertyId, isDone: false }];
}

export const toggleFollowUp = (list: readonly FollowUp[], id: string): FollowUp[] => list.map((item) => (item.id === id ? { ...item, isDone: !item.isDone } : item));
export const removeFollowUp = (list: readonly FollowUp[], id: string): FollowUp[] => list.filter((item) => item.id !== id);

/** Open items first, the soonest due at the top and undated ones after; finished items last. */
export function sortFollowUps(list: readonly FollowUp[]): FollowUp[] {
  return [...list].sort((a, b) => Number(a.isDone) - Number(b.isDone) || (a.dueOn ?? "9999").localeCompare(b.dueOn ?? "9999") || a.text.localeCompare(b.text));
}

/** The user's calendar day, as YYYY-MM-DD. */
export function localDay(now: Date): string {
  const two = (value: number) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

export interface DueState {
  label: string;
  tone: "overdue" | "today" | "later";
}

export function dueState(item: Pick<FollowUp, "dueOn" | "isDone">, today: string): DueState | null {
  if (item.dueOn === null) return null;
  const date = shortDay(item.dueOn);
  if (item.isDone || item.dueOn > today) return { label: date, tone: "later" };
  return item.dueOn === today ? { label: "Today", tone: "today" } : { label: `Overdue since ${date}`, tone: "overdue" };
}

export function parseFollowUps(raw: string | null): FollowUp[] {
  if (!raw) return [];
  try {
    const stored: unknown = JSON.parse(raw);
    if (!Array.isArray(stored)) return [];
    return stored
      .filter((entry): entry is Record<string, unknown> => typeof entry === "object" && entry !== null)
      .filter((entry) => typeof entry.id === "string" && typeof entry.text === "string" && tidy(entry.text) !== "")
      .map((entry) => ({
        id: entry.id as string,
        text: tidy(entry.text as string),
        dueOn: isDay(entry.dueOn) ? entry.dueOn : null,
        propertyId: typeof entry.propertyId === "string" ? entry.propertyId : null,
        isDone: entry.isDone === true,
      }))
      .slice(0, MAX_KEPT);
  } catch {
    return [];
  }
}
