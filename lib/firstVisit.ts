/**
 * lib/firstVisit.ts
 *
 * Whether to offer a newcomer the short tour. The website and the dashboard
 * share one answer, kept in this browser: whoever takes the tour or turns it
 * down in either place is not asked again in the other.
 */

import { hasSeenGuide } from "./decisionGuide";

export const TOUR_INVITE_KEY = "evalative.tourInvite.v1";

/** The words of the invitation, the same in both places. */
export const TOUR_INVITE = {
  question: "New to Evalative?",
  offer: "Take a 45-second tour.",
  start: "Start tour",
  dismiss: "Dismiss",
} as const;

type Store = Pick<Storage, "getItem" | "setItem">;

/**
 * True for someone who has neither answered the invitation nor used the
 * dashboard's opening question in this browser. With storage blocked the
 * answer could never be remembered, so nobody is asked.
 */
export function shouldInvite(store: Pick<Store, "getItem">): boolean {
  try {
    return store.getItem(TOUR_INVITE_KEY) === null && !hasSeenGuide(store);
  } catch {
    return false;
  }
}

/** Call it when the tour is started, from the invitation or from its button, and when the invitation is dismissed. */
export function rememberInvite(store: Pick<Store, "setItem">, answer: "started" | "dismissed"): void {
  try {
    store.setItem(TOUR_INVITE_KEY, answer);
  } catch {
    // Storage is blocked: shouldInvite() does not ask then either.
  }
}
