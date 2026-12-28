"use client";

/**
 * components/dashboard/personal/useDataExport.ts
 *
 * Collects everything somebody has saved and hands it over as one ZIP file.
 * It is put together in the browser, from what the dashboard may read
 * already. When any part cannot be fetched nothing is saved at all: a file
 * with something missing would be taken for the whole.
 */

import { useState } from "react";
import { readBrowserWork } from "../../../lib/agency/browserImport";
import { exportFiles, isNothingSaved, type ExportSource } from "../../../lib/agency/exportData";
import type { SharedSession } from "../../../lib/agency/sharedSession";
import { workspaceStorage } from "../../../lib/agency/workspaceStorage";
import { useAccountService } from "../../../lib/api/accountService";
import type { AgencyState, NewRecord } from "../../../lib/api/agency";
import {
  ApiError, describeRequestError, getAlerts, getDecisionJournal, getPortfolio, getSavedReport, listProperties, listSavedReports, type GetToken,
} from "../../../lib/api/client";
import { getProfit } from "../../../lib/api/profit";
import type { ProfitRecords } from "../../../lib/profit/types";
import { localDay } from "../../../lib/followUps";
import { readMonthlyReports, reportsOf } from "../../../lib/monthlyReport/store";
import { MONTHLY_REPORTS_KEY } from "../../../lib/personalSlots";
import { BRANDING_FIELDS, readBrandingDraft } from "../../../lib/reportPersonalisation";
import { saveFile } from "../../../lib/saveFile";
import { zipFiles } from "../../../lib/zipFile";
import { useAgencyAccount } from "../agency/AgencyAccountProvider";
import { useProfile } from "../workspace/ProfileProvider";

const TOO_MANY = 429;
/** The service counts requests by the minute, so a few waits of this length always reach the next one. */
const WAIT_MS = 20_000;
const MAX_WAITS = 4;
const GUEST = "guest";
const AGENCY_NOT_KNOWN = "Whether you work in an agency's workspace could not be checked yet. Nothing was downloaded. Try again in a moment.";
const NOTHING_SAVED = "There is nothing to download yet. Save a client, a listing or a property first.";

/** What went wrong here rather than at the service, in words for the reader. */
class ExportProblem extends Error {}

const describeProblem = (err: unknown): string => (err instanceof ExportProblem ? err.message : `${describeRequestError(err)} Nothing was downloaded.`);
const pause = (ms: number): Promise<void> => new Promise((resolve) => { window.setTimeout(resolve, ms); });

/** With many properties the service asks for a pause, which is no reason to give up. */
async function patiently<T>(load: () => Promise<T>, waitsLeft = MAX_WAITS): Promise<T> {
  try {
    return await load();
  } catch (err) {
    if (waitsLeft === 0 || !(err instanceof ApiError) || err.status !== TOO_MANY) throw err;
  }
  await pause(WAIT_MS);
  return patiently(load, waitsLeft - 1);
}

async function inTurn<T, R>(items: readonly T[], load: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = [];
  for (const item of items) results.push(await patiently(() => load(item)));
  return results;
}

type AccountPart = Pick<ExportSource, "homes" | "portfolio" | "alerts" | "decisions" | "reports">;
const NOT_FOUND = 404;

/** For an owner only; the service refuses it to everybody else. A service from before there was any has none. */
async function readProfit(state: AgencyState | null, getToken: GetToken | null): Promise<ProfitRecords | null> {
  if (getToken === null || !state?.agency || state.role !== "owner") return null;
  const { id } = state.agency;
  try {
    return await patiently(() => getProfit(getToken, id));
  } catch (err) {
    if (err instanceof ApiError && err.status === NOT_FOUND) return null;
    throw err;
  }
}

const NO_ACCOUNT: AccountPart = { homes: [], portfolio: null, alerts: [], decisions: [], reports: [] };

async function readAccount(getToken: GetToken): Promise<AccountPart> {
  const homes = await patiently(() => listProperties(getToken));
  const portfolio = await patiently(() => getPortfolio(getToken));
  const alerts = await patiently(() => getAlerts(getToken));
  const summaries = await patiently(() => listSavedReports(getToken));
  const decisions = await inTurn(homes, async ({ id }) => ({ propertyId: id, entries: await getDecisionJournal(getToken, id) }));
  const reports = await inTurn(summaries, ({ id }) => getSavedReport(getToken, id));
  return { homes, portfolio, alerts, decisions, reports };
}

async function readAgencyRecords(session: SharedSession): Promise<NewRecord[]> {
  // Twice: the first may be one that was already under way before the latest change.
  await session.sync();
  await session.sync();
  const { problem, isEnded } = session.getStatus();
  if (isEnded) throw new ExportProblem("You no longer have access to this agency's workspace.");
  // A change the service refused stays unsaved for good, but is in the records below, so it is no reason to stop.
  if (problem !== null) throw new ExportProblem(`${problem} Nothing was downloaded. Try again.`);
  return session.records();
}

/** What this browser holds for the person: the same lists they see on screen. */
function readOwnRecords(accountId: string | null, lookedUpIds: readonly string[]): NewRecord[] {
  try {
    const owner = accountId ?? GUEST;
    const { records } = readBrowserWork(window.localStorage, { accountId: owner, agencyId: owner, lookedUpIds, isBrowserShared: false, chosenIds: new Set() });
    // Months noted while signed out name no account, so the reader above leaves them out.
    const months = accountId === null ? reportsOf(readMonthlyReports(window.localStorage), null) : [];
    return [
      ...records.map(({ kind, key, data }): NewRecord => ({ kind, key, data })),
      ...months.map((report): NewRecord => ({ kind: "report", key: `${MONTHLY_REPORTS_KEY}~${report.month}`, data: { ...report } })),
    ];
  } catch {
    throw new ExportProblem("This browser did not let its storage be read. Nothing was downloaded.");
  }
}

function readBranding(): ExportSource["branding"] {
  const draft = readBrandingDraft(workspaceStorage);
  return BRANDING_FIELDS.every((field) => draft[field].trim() === "") ? null : draft;
}

interface Reader {
  state: AgencyState | null;
  session: SharedSession | null;
  accountId: string | null;
  /** Null when there is no account to ask. */
  getToken: GetToken | null;
}

async function readEverything({ state, session, accountId, getToken }: Reader, now: Date): Promise<ExportSource> {
  // Not known is not the same as none: the agency's records would be missing without a word.
  if (getToken !== null && state === null) throw new ExportProblem(AGENCY_NOT_KNOWN);
  const shared = session === null ? null : await readAgencyRecords(session);
  const account = getToken === null ? NO_ACCOUNT : await readAccount(getToken);
  return {
    exportedAt: now.toISOString(),
    agency: state?.agency ? { agency: state.agency, team: state.team } : null,
    branding: readBranding(),
    records: shared ?? readOwnRecords(accountId, account.homes.map((home) => home.id)),
    ...account,
    profit: await readProfit(state, getToken),
  };
}

export interface DataExport {
  /** Answers the name of the file that was handed over, or null when there is none. */
  download: () => Promise<string | null>;
  isBusy: boolean;
  problem: string | null;
}

export function useDataExport(): DataExport {
  const { state, session } = useAgencyAccount();
  const { isOn, getToken } = useAccountService();
  const { accountId } = useProfile();
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const download = async (): Promise<string | null> => {
    if (isBusy) return null;
    setIsBusy(true);
    setProblem(null);
    try {
      const now = new Date();
      const source = await readEverything({ state, session, accountId, getToken: isOn && accountId !== null ? getToken : null }, now);
      if (isNothingSaved(source)) throw new ExportProblem(NOTHING_SAVED);
      const name = `evalative-export-${localDay(now)}.zip`;
      saveFile(name, zipFiles(exportFiles(source), now));
      return name;
    } catch (err) {
      setProblem(describeProblem(err));
      return null;
    } finally {
      setIsBusy(false);
    }
  };
  return { download, isBusy, problem };
}
