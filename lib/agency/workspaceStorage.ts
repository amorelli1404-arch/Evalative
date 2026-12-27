/**
 * lib/agency/workspaceStorage.ts
 *
 * Where the dashboard keeps things. Every store in the dashboard reads and
 * writes here instead of the browser directly. For somebody who works in an
 * agency, the shared values go to the agency's records (sharedSession.ts);
 * everything else, and everything for everybody else, is this browser's own
 * storage as before.
 *
 * Storage can be blocked, and then the browser throws. That is left to the
 * callers, who all handle it and say so.
 */

import type { SharedSession } from "./sharedSession";
import { FACTS_CHANGED_EVENT } from "./events";

export interface WorkspaceStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

let shared: SharedSession | null = null;

/** From now on the shared values are this session's; null is the browser again. */
export function setSharedRecords(session: SharedSession | null): void {
  shared = session;
}

export const sharedRecords = (): SharedSession | null => shared;

export const workspaceStorage: WorkspaceStorage = {
  getItem: (key) => (shared?.owns(key) ? shared.getItem(key) : window.localStorage.getItem(key)),
  setItem: (key, value) => (shared?.owns(key) ? shared.setItem(key, value) : window.localStorage.setItem(key, value)),
  removeItem: (key) => (shared?.owns(key) ? shared.removeItem(key) : window.localStorage.removeItem(key)),
};

/** Tells the screens that stored values changed elsewhere, the way another tab's change is told. */
export function announceStoredChange(keys: readonly string[]): void {
  keys.forEach((key) => window.dispatchEvent(new StorageEvent("storage", { key })));
  window.dispatchEvent(new Event(FACTS_CHANGED_EVENT));
}

/** Calls back when one stored value was changed elsewhere: in another tab, or by a colleague. */
export function onStoredChange(isMine: (key: string) => boolean, callback: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || isMine(event.key)) callback();
  };
  window.addEventListener("storage", onStorage);
  return () => window.removeEventListener("storage", onStorage);
}
