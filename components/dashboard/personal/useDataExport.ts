"use client";

/**
 * components/dashboard/personal/useDataExport.ts
 *
 * Collects everything somebody has saved and hands it over as one ZIP file,
 * or the table of one page as a CSV file (../DownloadCsv.tsx). It is put
 * together in the browser, from what the dashboard may read
 * already. When any part cannot be fetched nothing is saved at all: a file
 * with something missing would be taken for the whole.
 */

import { useRef, useState } from "react";
import type { DecidedOpportunity } from "../../../lib/agencyOpportunities";
import { readBrowserWork } from "../../../lib/agency/browserImport";
import { exportFiles, isNothingSaved, pageFile, type ExportSource, type PageTable } from "../../../lib/agency/exportData";
import type { SharedSession } from "../../../lib/agency/sharedSession";
import { workspaceStorage } from "../../../lib/agency/workspaceStorage";
import { useAccountService } from "../../../lib/api/accountService";
import type { AgencyState, NewRecord } from "../../../lib/api/agency";
import {
  ApiError, describeRequestError, getAlerts, getDecisionJournal, getPortfolio, getSavedReport, listProperties, listSavedReports, type GetToken,
} from "../../../lib/api/client";
import { everyLead, getLeads, type Lead } from "../../../lib/api/leads";
import { getProfit } from "../../../lib/api/profit";
import type { ProfitRecords } from "../../../lib/profit/types";
import { localDay } from "../../../lib/followUps";
import { readMonthlyReports, reportsOf } from "../../../lib/monthlyReport/store";
import { MONTHLY_REPORTS_KEY } from "../../../lib/personalSlots";
import { BRANDING_FIELDS, readBrandingDraft } from "../../../lib/reportPersonalisation";
import { saveFile } from "../../../lib/saveFile";
import { zipFiles } from "../../../lib/zipFile";
import { useAgencyAccount } from "../agency/AgencyAccountProvider";
import { useAgency } from "../agency/AgencyProvider";
import { useOpportunityReader } from "../opportunities/useOpportunities";
import { useProfile } from "../workspace/ProfileProvider";
import { useWorkspace } from "../workspace/WorkspaceProvider";

const TOO_MANY = 429;
/** The service counts requests by the minute, so a few waits of this length always reach the next one. */
const WAIT_MS = 20_000;
const MAX_WAITS = 4;
const GUEST = "guest";
const AGENCY_NOT_KNOWN = "Whether you work in an agency's workspace could not be checked yet. Nothing was downloaded. Try again in a moment.";
const NOT_LOADED = "Your properties have not loaded, so your opportunities could not be worked out. Nothing was downloaded. Reload the page and try again.";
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

/** Null from a service that does not have this part. */
async function ifThere<T>(load: () => Promise<T>): Promise<T | null> {
  try {
    return await load();
  } catch (err) {
    if (err instanceof ApiError && err.status === NOT_FOUND) return null;
    throw err;
  }
}

/** For an owner only; the service refuses it to everybody else. */
async function readProfit(state: AgencyState | null, getToken: GetToken | null): Promise<ProfitRecords | null> {
  if (getToken === null || !state?.agency || state.role !== "owner") return null;
  const { id } = state.agency;
  return ifThere(() => patiently(() => getProfit(getToken, id)));
}

/** The service decides which leads the person may have. */
async function readLeads(state: AgencyState | null, getToken: GetToken | null): Promise<Lead[] | null> {
  if (getToken === null || !state?.agency) return null;
  const { id } = state.agency;
  return ifThere(() => everyLead((after) => patiently(() => getLeads(getToken, id, "all", after))));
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

/** The records, and who looks after each. */
async function readAgencyRecords(session: SharedSession): Promise<Pick<ExportSource, "records" | "people">> {
  // Twice: the first may be one that was already under way before the latest change.
  await session.sync();
  await session.sync();
  const { problem, isEnded } = session.getStatus();
  if (isEnded) throw new ExportProblem("You no longer have access to this agency's workspace.");
  // A change the service refused stays unsaved for good, but is in the records below, so it is no reason to stop.
  if (problem !== null) throw new ExportProblem(`${problem} Nothing was downloaded. Try again.`);
  return { records: session.records(), people: session.peopleOf() };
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

/** The records, and what `readParts` fetches from the account beside them. */
async function readSource({ state, session, accountId, getToken }: Reader, now: Date, readParts: (getToken: GetToken) => Promise<AccountPart>): Promise<ExportSource> {
  // Not known is not the same as none: the agency's records would be missing without a word.
  if (getToken !== null && state === null) throw new ExportProblem(AGENCY_NOT_KNOWN);
  const shared = session === null ? null : await readAgencyRecords(session);
  const account = getToken === null ? NO_ACCOUNT : await readParts(getToken);
  return {
    exportedAt: now.toISOString(),
    agency: state?.agency ? { agency: state.agency, team: state.team, teams: state.teams } : null,
    branding: null,
    records: shared?.records ?? readOwnRecords(accountId, account.homes.map((home) => home.id)),
    people: shared?.people ?? null,
    ...account,
    profit: null,
    leads: null,
  };
}

async function readEverything(reader: Reader, now: Date): Promise<ExportSource> {
  const { state, getToken } = reader;
  return { ...await readSource(reader, now, readAccount), branding: readBranding(), profit: await readProfit(state, getToken), leads: await readLeads(state, getToken) };
}

/** Only what one page's table is made of. The homes give their addresses to the ids. */
async function readForPage(reader: Reader, page: PageTable, now: Date): Promise<ExportSource> {
  const source = await readSource(reader, now, async (getToken) => ({ ...NO_ACCOUNT, homes: await patiently(() => listProperties(getToken)) }));
  return page === "leads" ? { ...source, leads: await readLeads(reader.state, reader.getToken) } : source;
}

/** Who is asking, and what Opportunities lists. */
function useReader(): { reader: Reader; readOpportunities: (now: Date) => readonly DecidedOpportunity[] } {
  const { state, session } = useAgencyAccount();
  const { isOn, getToken } = useAccountService();
  const { accountId } = useProfile();
  const { isSample } = useAgency();
  const { isAccountUnavailable } = useWorkspace();
  const opportunitiesOn = useOpportunityReader();
  // Asked for after the records were fetched, so from what is on the page by then and not from when the button was pressed.
  const latest = useRef({ isSample, isAccountUnavailable, opportunitiesOn });
  latest.current = { isSample, isAccountUnavailable, opportunitiesOn };
  const reader: Reader = { state, session, accountId, getToken: isOn && accountId !== null ? getToken : null };
  const readOpportunities = (now: Date) => {
    if (latest.current.isSample) return [];
    const { items, isLoading } = latest.current.opportunitiesOn(localDay(now));
    // Without its properties the list is shorter than it should be.
    if (reader.getToken !== null && (isLoading || latest.current.isAccountUnavailable)) throw new ExportProblem(NOT_LOADED);
    return items;
  };
  return { reader, readOpportunities };
}

/** The name of the file that was handed over, or why there is none. */
type Outcome = { name: string; problem: null } | { name: null; problem: string };

/** Makes a file and hands it over. Answers null when one is on its way already. */
function useSaving(make: (now: Date) => Promise<{ name: string; content: Blob }>): { save: () => Promise<Outcome | null>; isBusy: boolean } {
  const [isBusy, setIsBusy] = useState(false);
  const save = async (): Promise<Outcome | null> => {
    if (isBusy) return null;
    setIsBusy(true);
    try {
      const { name, content } = await make(new Date());
      saveFile(name, content);
      return { name, problem: null };
    } catch (err) {
      return { name: null, problem: describeProblem(err) };
    } finally {
      setIsBusy(false);
    }
  };
  return { save, isBusy };
}

/** One page's table as a file of its own. */
export function usePageExport(page: PageTable) {
  const { reader, readOpportunities } = useReader();
  return useSaving(async (now) => {
    const source = await readForPage(reader, page, now);
    const file = pageFile(source, page, page === "opportunities" ? readOpportunities(now) : []);
    if (file === null) throw new ExportProblem("There is nothing to download here yet.");
    return { name: `evalative-${page}-${localDay(now)}.csv`, content: new Blob([file.text], { type: "text/csv;charset=utf-8" }) };
  });
}

export interface DataExport {
  /** Answers the name of the file that was handed over, or null when there is none. */
  download: () => Promise<string | null>;
  isBusy: boolean;
  problem: string | null;
}

export function useDataExport(): DataExport {
  const { reader, readOpportunities } = useReader();
  const [problem, setProblem] = useState<string | null>(null);
  const { save, isBusy } = useSaving(async (now) => {
    const source = await readEverything(reader, now);
    if (isNothingSaved(source)) throw new ExportProblem(NOTHING_SAVED);
    return { name: `evalative-export-${localDay(now)}.zip`, content: zipFiles(exportFiles(source, readOpportunities(now)), now) };
  });

  const download = async (): Promise<string | null> => {
    setProblem(null);
    const outcome = await save();
    if (outcome !== null) setProblem(outcome.problem);
    return outcome?.name ?? null;
  };
  return { download, isBusy, problem };
}
