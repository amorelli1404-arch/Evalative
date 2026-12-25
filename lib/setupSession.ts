/**
 * lib/setupSession.ts
 *
 * Whether the first-time setup is shown, and what a browser tab remembers of
 * one in progress. Kept apart from the setup's forms (lib/onboarding.ts), so
 * the dashboard can decide without loading them.
 *
 * Each account has its own: a setup left open by one person must not carry
 * on with their home for the next one to sign in.
 */

import { isLocalId } from "./localPortfolio";
import type { WorkspaceProfile } from "./profile";

export interface SetupSession {
  /** The user is in the middle of it, so it stays up once a home exists. */
  isOpen: boolean;
  /** The home this setup created. */
  homeId: string | null;
}

export const NO_SESSION: SetupSession = { isOpen: false, homeId: null };

export const setupSessionKey = (accountId: string | null): string => `evalative.setup.session.v2:${encodeURIComponent(accountId ?? "guest")}`;

export function readSetupSession(store: Pick<Storage, "getItem">, accountId: string | null): SetupSession {
  try {
    const stored: unknown = JSON.parse(store.getItem(setupSessionKey(accountId)) ?? "null");
    if (typeof stored !== "object" || stored === null) return NO_SESSION;
    const { isOpen, homeId } = stored as Record<string, unknown>;
    return { isOpen: isOpen === true, homeId: typeof homeId === "string" && isLocalId(homeId) ? homeId : null };
  } catch {
    return NO_SESSION;
  }
}

export function writeSetupSession(store: Pick<Storage, "setItem">, accountId: string | null, session: SetupSession): void {
  try {
    store.setItem(setupSessionKey(accountId), JSON.stringify(session));
  } catch {
    // Storage is blocked: remembered until the page is left.
  }
}

/** The whole setup, one quiet line offering it, or nothing. */
export type SetupDisplay = "steps" | "offer" | "none";

export function setupDisplay(input: { status: WorkspaceProfile["onboarding"]["status"]; homeCount: number; isOpen: boolean; isAccountUnavailable: boolean }): SetupDisplay {
  if (input.status === "done" || input.status === "dismissed") return "none";
  // Also before the first step is finished: that step is what adds the home.
  if (input.isOpen) return "steps";
  // An account that could not be read may well have homes.
  return input.homeCount === 0 && !input.isAccountUnavailable ? "steps" : "offer";
}
