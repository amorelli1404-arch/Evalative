/**
 * lib/agency/ownLists.ts
 *
 * Typed-in properties and follow-ups are kept for each account, like clients
 * and listings. They used to be one list for the whole browser, with nothing
 * in it to say whose it is. Somebody who is alone in their browser gets that
 * old list under their own name without a word. Where another account has
 * been here too, the person is asked once which are theirs
 * (components/dashboard/agency/useOwnQuestion.ts), and the rest stays as it is.
 *
 * What is typed in while signed out is such a list as well: it goes along
 * with whoever signs in next, as it always did.
 */

import { MONTHLY_REPORTS_KEY } from "../personalSlots";
import { LOCAL_PORTFOLIO_KEY, parseLocalProperties, type LocalProperty } from "../localPortfolio";
import type { RecordData } from "./merge";
import { LISTS, parseObjects, type ListValue, type RecordKind } from "./sharedKeys";
import type { WorkspaceStorage } from "./workspaceStorage";

const NOBODY = "guest";
/** Says only that this account has been here, for people who keep nothing else under their name. */
const USED_BY_PREFIX = "evalative.usedBy.v1:";
/** The ones a person said are not theirs, so they are not asked again. */
const NOT_MINE_PREFIX = "evalative.notMine.v1:";
const PER_ACCOUNT_PREFIXES: readonly string[] = [...LISTS.filter((list) => list.isPerAccount).map((list) => `${list.name}:`), "evalative.profile.v1:", "evalative.agency.member.v1:", USED_BY_PREFIX];
const UNSIGNED_KINDS: readonly RecordKind[] = ["property", "task"];
const UNSIGNED_LISTS = LISTS.filter(({ kind }) => UNSIGNED_KINDS.includes(kind));

type OwnerId = string | null;
const nameOf = (accountId: OwnerId): string => encodeURIComponent(accountId ?? NOBODY);
const ownKey = (list: ListValue, accountId: OwnerId): string => `${list.name}:${nameOf(accountId)}`;
/** Where such a list can lie without the name of an account. */
const unsignedKeys = (list: ListValue, accountId: OwnerId): string[] => [list.name, `${list.name}:${NOBODY}`].filter((key) => key !== ownKey(list, accountId));
const idIn = (item: unknown): string => (typeof item === "object" && item !== null ? String((item as RecordData).id ?? "") : "");

function readRaw(text: string | null): unknown[] | null {
  try {
    const stored: unknown = JSON.parse(text ?? "null");
    return Array.isArray(stored) ? stored : null;
  } catch {
    return null;
  }
}

/** Whether what is stored here tells of another account than this one. */
export function hasOtherAccount(store: Pick<WorkspaceStorage, "getItem">, storedKeys: readonly string[], accountId: OwnerId): boolean {
  const known = [nameOf(accountId), NOBODY];
  if (storedKeys.some((key) => PER_ACCOUNT_PREFIXES.some((prefix) => key.startsWith(prefix) && !known.includes(key.slice(prefix.length))))) return true;
  // The months are one list for everybody, and each says whose it is.
  return parseObjects(store.getItem(MONTHLY_REPORTS_KEY) ?? "[]").some((report) => {
    const owner = (report as RecordData).accountId;
    return typeof owner === "string" && owner !== accountId;
  });
}

/** Writes both lists or neither. A browser that is nearly full has no room for the same work twice, so then the old one makes way first. */
function moveBetween(store: WorkspaceStorage, from: { key: string; before: string; after: string | null }, to: { key: string; text: string }): void {
  const leave = () => (from.after === null ? store.removeItem(from.key) : store.setItem(from.key, from.after));
  try {
    store.setItem(to.key, to.text);
  } catch {
    leave();
    try {
      store.setItem(to.key, to.text);
    } catch (err) {
      store.setItem(from.key, from.before);
      throw err;
    }
  }
  leave();
}

/** Puts the items `isTaken` answers true for on the account's own list. Answers the names of the lists that changed. */
function takeOver(store: WorkspaceStorage, accountId: OwnerId, isTaken: (item: unknown) => boolean): string[] {
  return UNSIGNED_LISTS.flatMap((list) => unsignedKeys(list, accountId).flatMap((key) => {
    const before = store.getItem(key);
    const items = readRaw(before);
    // What cannot be read is left where it is.
    if (before === null || items === null) return [];
    const taken = items.filter(isTaken);
    if (taken.length === 0) return [];
    const own = readRaw(store.getItem(ownKey(list, accountId))) ?? [];
    const ownIds = new Set(own.map(idIn));
    const left = items.filter((item) => !isTaken(item));
    const text = JSON.stringify([...own, ...taken.filter((item) => !ownIds.has(idIn(item)))]);
    moveBetween(store, { key, before, after: left.length === 0 ? null : JSON.stringify(left) }, { key: ownKey(list, accountId), text });
    return [ownKey(list, accountId)];
  }));
}

/** Before anything is read for an account: the old lists become theirs when nobody else has been here. Answers the names of the lists that changed. Throws when storage is blocked. */
export function settleOwnLists(store: WorkspaceStorage, storedKeys: readonly string[], accountId: OwnerId): string[] {
  const moved = hasOtherAccount(store, storedKeys, accountId) ? [] : takeOver(store, accountId, () => true);
  if (accountId !== null) store.setItem(`${USED_BY_PREFIX}${nameOf(accountId)}`, "1");
  return moved;
}

/** A typed-in property or a task, for the person to say whether it is theirs. */
export interface UnsureItem {
  id: string;
  kind: "property" | "task";
  label: string;
  data: RecordData;
}

const notMineKey = (accountId: string): string => `${NOT_MINE_PREFIX}${nameOf(accountId)}`;
const notMineIds = (store: Pick<WorkspaceStorage, "getItem">, accountId: string): ReadonlySet<string> => new Set((readRaw(store.getItem(notMineKey(accountId))) ?? []).map(String));

/** What lies here without a name, as far as this account has not got it: still to be asked about, and already answered with no. */
export function unsureItems(store: Pick<WorkspaceStorage, "getItem">, accountId: string): { asked: UnsureItem[]; declined: UnsureItem[] } {
  const items = UNSIGNED_LISTS.flatMap((list) => {
    const seen = new Set((readRaw(store.getItem(ownKey(list, accountId))) ?? []).map(idIn));
    return unsignedKeys(list, accountId).flatMap((key) => list.parse(store.getItem(key) ?? "[]") as RecordData[]).flatMap((data): UnsureItem[] => {
      const id = String(data.id);
      if (seen.has(id)) return [];
      seen.add(id);
      return [{ id, kind: list.kind === "task" ? "task" : "property", label: String(data.name ?? data.text ?? "Without a name"), data }];
    });
  });
  const declined = notMineIds(store, accountId);
  return { asked: items.filter(({ id }) => !declined.has(id)), declined: items.filter(({ id }) => declined.has(id)) };
}

/** The person's answer about everything they were shown: these are mine, the others are not. Answers the names of the lists that changed. Throws when the browser refuses. */
export function answerOwn(store: WorkspaceStorage, accountId: string, shown: readonly UnsureItem[], mine: ReadonlySet<string>): string[] {
  const moved = takeOver(store, accountId, (item) => mine.has(idIn(item)));
  const others = shown.filter(({ id }) => !mine.has(id)).map(({ id }) => id);
  if (others.length > 0) store.setItem(notMineKey(accountId), JSON.stringify([...Array.from(notMineIds(store, accountId)), ...others]));
  return moved;
}

/** Takes back a "not mine", so that the question is there again. */
export const askAgain = (store: WorkspaceStorage, accountId: string): void => store.removeItem(notMineKey(accountId));

/** A typed-in property from whichever list in this browser holds it. */
export function findStoredHome(store: Pick<WorkspaceStorage, "getItem">, storedKeys: readonly string[], id: string): LocalProperty | null {
  return storedKeys.filter((key) => key === LOCAL_PORTFOLIO_KEY || key.startsWith(`${LOCAL_PORTFOLIO_KEY}:`)).flatMap((key) => parseLocalProperties(store.getItem(key))).find((home) => home.id === id) ?? null;
}
