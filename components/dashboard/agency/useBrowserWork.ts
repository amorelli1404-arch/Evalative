"use client";

/**
 * components/dashboard/agency/useBrowserWork.ts
 *
 * What the person kept in this browser before they joined the agency, and
 * bringing it in. The browser's copy is only read. A record counts as brought
 * in once the agency's records, read back from the server, hold it as it is
 * here, so an import that stopped halfway simply shows what is left, and what
 * the agency has in another version is said and never deleted.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSWRConfig } from "swr";
import {
  arrivalOf, inBatches, isMonthly, monthIn, readBrowserWork, receiptOf, removableKeys, removableScenarios, removeBrowserWork, withMonth, withOwnHomes,
  type BrowserRecord, type BrowserWork,
} from "../../../lib/agency/browserImport";
import { hasOtherAccount, type UnsureItem } from "../../../lib/agency/ownLists";
import { describeSyncError, isRefusalForNow, type SharedSession } from "../../../lib/agency/sharedSession";
import { announceStoredChange } from "../../../lib/agency/workspaceStorage";
import type { AgencyApi, NewRecord } from "../../../lib/api/agency";
import { ApiError, describeRequestError } from "../../../lib/api/client";
import { useProperties } from "../../../lib/api/hooks";
import { MONTHLY_REPORTS_KEY } from "../../../lib/personalSlots";
import { removedKey } from "../../../lib/removedRecords";
import { useProfile } from "../workspace/ProfileProvider";
import { useAgencyAccount, useSyncStatus } from "./AgencyAccountProvider";

const NOTHING: BrowserWork = { records: [], unsure: [] };
const NONE: ReadonlySet<string> = new Set();
const CLIENT_ERROR_MIN = 400;
const SERVER_ERROR_MIN = 500;
const RECEIPTS_PREFIX = "evalative.agency.broughtIn.v1";

/** About the records themselves. No room, or too much at once, is true of any part of them: then the import stops and says so. */
const isRefusal = (err: unknown): boolean => err instanceof ApiError && err.status >= CLIENT_ERROR_MIN && err.status < SERVER_ERROR_MIN && !isRefusalForNow(err) && err.status !== 401 && err.status !== 403;

const WITH_A_COLLEAGUE = "a colleague already works on that.";

/** Sends one batch, and answers why some were left out. When the server will not take it, halves it until only the records it means are left out. */
async function sendBatch(api: AgencyApi, agencyId: string, records: readonly NewRecord[]): Promise<string[]> {
  try {
    const { with_colleague: left } = await api.importRecords(agencyId, records.map(({ kind, key, data }) => ({ kind, key, data })));
    return left > 0 ? [WITH_A_COLLEAGUE] : [];
  } catch (err) {
    if (!isRefusal(err)) throw err;
    if (records.length === 1) return [describeRequestError(err)];
    const half = Math.ceil(records.length / 2);
    return [...(await sendBatch(api, agencyId, records.slice(0, half))), ...(await sendBatch(api, agencyId, records.slice(half)))];
  }
}

/** What was brought in from this browser before. Without it, nothing is lost: a record that was changed since only counts as another version. */
function readReceipts(key: string): ReadonlySet<string> {
  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(key) ?? "[]");
    return new Set(Array.isArray(stored) ? stored.filter((item): item is string => typeof item === "string") : []);
  } catch {
    return NONE;
  }
}

function writeReceipts(key: string, receipts: readonly string[]): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(receipts));
  } catch {
    // As above.
  }
}

/** The record as the agency has it. A month is put together from its homes' records there. */
const heldBy = (session: SharedSession, record: NewRecord) => (isMonthly(record) ? monthIn(session.getItem(MONTHLY_REPORTS_KEY), record) : session.dataOf(record));
const arrivalsOf = (session: SharedSession, records: readonly BrowserRecord[], receipts: ReadonlySet<string>) => records.map((record) => arrivalOf(record, heldBy(session, record), receipts));

/** Puts this browser's homes into the agency's months. The ones it has stay as they are. */
function addToMonths(session: SharedSession, records: readonly NewRecord[]): boolean {
  const months = records.filter((record) => isMonthly(record) && arrivalOf(record, heldBy(session, record), NONE) === "waiting");
  months.forEach((record) => session.setItem(MONTHLY_REPORTS_KEY, withMonth(session.getItem(MONTHLY_REPORTS_KEY), withOwnHomes(record, heldBy(session, record) ?? null))));
  if (months.length > 0) announceStoredChange([MONTHLY_REPORTS_KEY]);
  return months.length > 0;
}

export interface BrowserWorkState {
  /** Not in the agency yet. */
  waiting: readonly NewRecord[];
  /** Homes looked up on this account before it joined, which colleagues cannot see yet. */
  homesWaiting: number;
  /** How many the agency has in a version of its own. They stay in this browser. */
  apart: number;
  /** Properties and tasks that may belong to another account in this browser. */
  unsure: readonly UnsureItem[];
  chosenIds: ReadonlySet<string>;
  choose: (id: string, isChosen: boolean) => void;
  /** Nothing is waiting, and the copy of what arrived is still in this browser. */
  hasCopy: boolean;
  isBusy: boolean;
  problem: string | null;
  bringIn: () => Promise<boolean>;
  removeCopy: () => boolean;
}

/** Null outside an agency, and until it is known what there is. */
export function useBrowserWork(): BrowserWorkState | null {
  const { state, session, api } = useAgencyAccount();
  const { accountId } = useProfile();
  const { properties } = useProperties();
  const { mutate } = useSWRConfig();
  const { unsaved } = useSyncStatus(session);
  const agencyId = state?.agency?.id ?? null;
  const [work, setWork] = useState<BrowserWork>(NOTHING);
  const [receipts, setReceipts] = useState<ReadonlySet<string>>(NONE);
  const [chosenIds, setChosenIds] = useState<ReadonlySet<string>>(NONE);
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const receiptsKey = `${RECEIPTS_PREFIX}:${agencyId}:${accountId}`;

  const read = useCallback(() => {
    if (agencyId === null || accountId === null || properties === undefined) return;
    setReceipts(readReceipts(receiptsKey));
    try {
      const isBrowserShared = hasOtherAccount(window.localStorage, Object.keys(window.localStorage), accountId);
      setWork(readBrowserWork(window.localStorage, { accountId, agencyId, lookedUpIds: properties.map((property) => property.id), isBrowserShared, chosenIds }));
    } catch {
      // Storage is blocked, so nothing was kept here.
      setWork(NOTHING);
    }
  }, [agencyId, accountId, properties, receiptsKey, chosenIds]);
  useEffect(read, [read]);

  // Asked again when something was saved or fetched, because what the agency holds has changed then.
  const arrivals = useMemo(() => (session === null ? [] : arrivalsOf(session, work.records, receipts)), [session, work, receipts, unsaved, isBusy]); // eslint-disable-line react-hooks/exhaustive-deps

  if (session === null || api === null || agencyId === null || properties === undefined) return null;
  const waiting = work.records.filter((_, index) => arrivals[index] === "waiting");
  const removable = removableKeys(work.records, arrivals);
  const scenariosOf = removableScenarios(work.records, arrivals);

  const bringIn = async (): Promise<boolean> => {
    if (isBusy) return false;
    setIsBusy(true);
    setProblem(null);
    try {
      const refused: string[] = [];
      for (const batch of inBatches(waiting.filter((record) => !isMonthly(record) && session.dataOf(record) === undefined))) refused.push(...(await sendBatch(api, agencyId, batch)));
      await api.importHomes();
      // Twice: the first may be one that was already under way before the records arrived.
      await session.sync();
      await session.sync();
      if (addToMonths(session, waiting)) await session.sync();
      const now = arrivalsOf(session, work.records, receipts);
      const { unsaved: left, problem: cause, refused: refusal } = session.getStatus();
      const unsent = left === 0 ? null : cause ?? refusal ?? "Some changes are not saved yet.";
      if (unsent === null) writeReceipts(receiptsKey, work.records.filter((_, index) => now[index] === "arrived").map(receiptOf));
      await mutate(() => true);
      const missing = now.filter((arrival) => arrival === "waiting").length;
      if (unsent !== null) setProblem(`${unsent} The copy in this browser is unchanged. Try again.`);
      else if (missing > 0) setProblem(refused.length > 0 ? `${missing} of ${waiting.length} could not be brought in: ${refused[0]} The copy in this browser is unchanged.` : `${missing} of ${waiting.length} have not arrived yet. The copy in this browser is unchanged. Try again.`);
      return missing === 0 && unsent === null;
    } catch (err) {
      setProblem(`${describeSyncError(err)} The copy in this browser is unchanged, and nothing is brought in twice.`);
      return false;
    } finally {
      setIsBusy(false);
      read();
    }
  };

  const removeCopy = (): boolean => {
    // Not before the server has every change: until then this is the only copy that lasts.
    if (waiting.length > 0 || session.getStatus().unsaved > 0) return false;
    // With what was removed here before: those details would otherwise stay behind, with no page to see them on.
    const isRemoved = removeBrowserWork(window.localStorage, [...removable, removedKey(accountId)], scenariosOf);
    if (!isRemoved) setProblem("This browser did not allow the copy to be removed. You can clear this site's data in the browser settings.");
    read();
    return isRemoved;
  };

  const choose = (id: string, isChosen: boolean) => setChosenIds((now) => new Set(isChosen ? [...Array.from(now), id] : Array.from(now).filter((one) => one !== id)));

  return {
    waiting,
    homesWaiting: properties.filter((property) => property.is_only_yours === true).length,
    apart: arrivals.filter((arrival) => arrival === "apart").length,
    // One that was brought in is no longer a question.
    unsure: work.unsure.filter(({ id, kind }) => session.dataOf({ kind, key: encodeURIComponent(id) }) === undefined),
    chosenIds, choose,
    hasCopy: removable.length + scenariosOf.length > 0 && waiting.length === 0,
    isBusy, problem, bringIn, removeCopy,
  };
}
