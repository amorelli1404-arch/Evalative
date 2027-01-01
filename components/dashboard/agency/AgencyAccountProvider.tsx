"use client";

/**
 * components/dashboard/agency/AgencyAccountProvider.tsx
 *
 * Which agency the signed-in person works in, and its shared records. It
 * stands above everything that reads stored work, and opens the workspace
 * only once it is known whose work to show: the agency's, or this browser's.
 * Joining or leaving an agency opens the workspace afresh on the other one.
 * So does a change in what the person may see at the agency they work in.
 *
 * The samples never ask; without the account service everybody works in
 * their own browser, as before.
 */

import { useUser } from "@clerk/nextjs";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { useSWRConfig } from "swr";
import { SharedSession, isRefusalForNow, type SyncStatus } from "../../../lib/agency/sharedSession";
import { announceStoredChange, setSharedRecords, sharedRecords } from "../../../lib/agency/workspaceStorage";
import { useAccountService } from "../../../lib/api/accountService";
import { agencyApi, type AgencyApi, type AgencyState } from "../../../lib/api/agency";
import { ApiError, describeRequestError } from "../../../lib/api/client";
import { useRereadOnReturn } from "../../../lib/api/hooks";
import { BRANDING_FIELDS, BRANDING_STORAGE_KEY } from "../../../lib/reportPersonalisation";
import { SecondaryButton } from "../cards";
import { PaperAgencyContext } from "../PaperBrand";
import { ErrorState, LoadingState } from "../states";
import SettleOwnLists from "./SettleOwnLists";

/** How long somebody not known to work in an agency waits for the answer before their own workspace opens. */
const MAX_WAIT_MS = 6_000;
const REFRESH_AFTER_MS = 60_000;
const NOT_FOUND = 404;
const MEMBER_PREFIX = "evalative.agency.member.v1";

export interface AgencyAccount {
  /** Null while the service has not answered about agencies; Settings then offers nothing about them. */
  state: AgencyState | null;
  /** The shared records, while the person works in an agency. */
  session: SharedSession | null;
  api: AgencyApi | null;
  /** Why the service could not say whether the person works in an agency. */
  problem: string | null;
  /** It answered, and refused: too much was asked of it, or something has to be put right first. */
  isRefused: boolean;
  /** Makes a change and shows its outcome. Answers what went wrong, or null. */
  run: (action: (api: AgencyApi) => Promise<AgencyState>) => Promise<string | null>;
  /** Asks again, after the first answer did not come. */
  retry: () => void;
}

const OWN_BROWSER: AgencyAccount = { state: null, session: null, api: null, problem: null, isRefused: false, run: () => Promise.resolve("This is not available here."), retry: () => undefined };
const AgencyAccountContext = createContext<AgencyAccount>(OWN_BROWSER);

export const useAgencyAccount = (): AgencyAccount => useContext(AgencyAccountContext);
/** True when what is saved here goes to the agency, and not only to this browser. */
export const useIsShared = (): boolean => useAgencyAccount().session !== null;

const NO_STATUS: SyncStatus = { unsaved: 0, problem: null, refused: null, clash: null, isEnded: false };
const neverChanges = () => () => undefined;
export function useSyncStatus(session: SharedSession | null): SyncStatus {
  return useSyncExternalStore(session?.subscribe ?? neverChanges, session?.getStatus ?? (() => NO_STATUS), () => NO_STATUS);
}

const memberKey = (accountId: string): string => `${MEMBER_PREFIX}:${encodeURIComponent(accountId)}`;
/** Remembered so that this browser's own copy is never shown in place of the agency's when the service is down. */
function rememberMember(accountId: string, isMember: boolean): void {
  try {
    if (isMember) window.localStorage.setItem(memberKey(accountId), "1");
    else window.localStorage.removeItem(memberKey(accountId));
  } catch {
    // Storage is blocked: then there is no copy to confuse it with either.
  }
}
function wasMember(accountId: string): boolean {
  try {
    return window.localStorage.getItem(memberKey(accountId)) !== null;
  } catch {
    return false;
  }
}

/** Who a report is from: the person's own details, and the agency's where they left one blank. */
function brandingText({ agency, contact, team }: AgencyState): string {
  const accountName = team.find((person) => person.is_you)?.name;
  const own = { ...contact, contact_name: contact.contact_name ?? accountName };
  return JSON.stringify(Object.fromEntries(BRANDING_FIELDS.map((field) => [field, own[field] ?? agency?.[field] ?? ""])));
}

type View =
  /** `waiting` could not be replaced yet by a session of what the person can see now, and may hold changes nobody else has. */
  | { phase: "checking"; waiting?: SharedSession | null }
  | { phase: "failed"; message: string; waiting: SharedSession | null }
  | { phase: "open"; state: AgencyState | null; session: SharedSession | null; problem: string | null; isRefused?: boolean };

const OWN: Extract<View, { phase: "open" }> = { phase: "open", state: null, session: null, problem: null };

/** The person's agency as the service last described it, and its records once they are all here. */
function useAgencyView(accountId: string | null, api: AgencyApi | null) {
  const { mutate } = useSWRConfig();
  const [view, setView] = useState<View>({ phase: "checking" });
  const session = useRef<SharedSession | null>(null);
  const sessionAgencyId = useRef<string | null>(null);
  const checkedAt = useRef(0);
  /** Which account and visit the answers are for; an answer for an earlier one is dropped. */
  const turn = useRef(0);

  const show = useCallback(async (state: AgencyState, mine: number): Promise<void> => {
    if (accountId === null || api === null) return;
    const current = session.current;
    const agencyId = state.agency?.id ?? null;
    checkedAt.current = Date.now();
    const isSameAgency = agencyId !== null && current !== null && sessionAgencyId.current === agencyId;
    if (isSameAgency && !current.getStatus().isOutdated) {
      current.setFixed(BRANDING_STORAGE_KEY, brandingText(state));
      setView({ phase: "open", state, session: current, problem: null });
      return;
    }
    // Known before the records are read: a big agency's take a while, and the person's own workspace is not to come first.
    if (agencyId !== null) rememberMember(accountId, true);
    const next = agencyId === null ? null : new SharedSession({ accountId, agencyId, api, browser: window.localStorage, onRemoteChange: announceStoredChange, isHidden: () => document.hidden });
    try {
      if (next !== null) await next.open();
    } catch (err) {
      next?.close();
      throw err;
    }
    if (turn.current !== mine || session.current !== current) {
      next?.close();
      // Another answer was quicker: what this one says still counts.
      return turn.current === mine ? show(state, mine) : undefined;
    }
    next?.setFixed(BRANDING_STORAGE_KEY, brandingText(state));
    if (isSameAgency) {
      next?.takeOver(current);
      current.close();
    } else {
      // Its last changes were sent before the person asked to leave it.
      current?.leave();
    }
    session.current = next;
    sessionAgencyId.current = agencyId;
    setSharedRecords(next);
    rememberMember(accountId, next !== null);
    setView({ phase: "open", state, session: next, problem: null });
    // The homes on the account are the agency's now, or no longer, and what was fetched before may not be theirs to see.
    if (next !== null || current !== null) void mutate(() => true, undefined, { revalidate: true });
  }, [accountId, api, mutate]);

  const check = useCallback(async (mine: number): Promise<void> => {
    if (accountId === null || api === null) return;
    try {
      const state = await api.read();
      if (turn.current !== mine) return;
      // Found out here that the person was removed: said so, rather than quietly showing something else.
      if (state.agency === null && session.current !== null) {
        rememberMember(accountId, false);
        const ended = session.current;
        ended.end();
        setView((now) => (now.phase === "open" ? now : { phase: "open", state, session: ended, problem: null }));
      } else await show(state, mine);
    } catch (err) {
      const waiting = session.current;
      if (turn.current !== mine || (waiting !== null && !waiting.getStatus().isOutdated)) return;
      const message = describeRequestError(err);
      if (waiting !== null || wasMember(accountId)) setView({ phase: "failed", message, waiting });
      else setView({ ...OWN, problem: err instanceof ApiError && err.status === NOT_FOUND ? null : message, isRefused: isRefusalForNow(err) });
    }
  }, [accountId, api, show]);

  useEffect(() => {
    if (accountId === null || api === null) return undefined;
    turn.current += 1;
    const mine = turn.current;
    setView({ phase: "checking" });
    void check(mine);
    const timer = window.setTimeout(() => {
      if (!wasMember(accountId)) setView((now) => (now.phase === "checking" ? OWN : now));
    }, MAX_WAIT_MS);
    return () => {
      window.clearTimeout(timer);
      turn.current += 1;
      const last = session.current;
      session.current = null;
      // After the pages inside have put away their last changes.
      window.setTimeout(() => {
        last?.leave();
        if (sharedRecords() === last) setSharedRecords(null);
      }, 0);
    };
  }, [accountId, api, check]);

  const run = useCallback(async (action: (api: AgencyApi) => Promise<AgencyState>): Promise<string | null> => {
    if (api === null) return "This is not available here.";
    const mine = turn.current;
    let state: AgencyState;
    try {
      // What is not saved yet still belongs to the agency being left.
      await session.current?.sync();
      if (session.current?.getStatus().isOutdated) {
        // Sending waits for a session of what the person can see now.
        await check(mine);
        if (session.current?.getStatus().isOutdated) return "Your agency's workspace could not be reached, so nothing was changed. Try again.";
        await session.current?.sync();
      }
      state = await action(api);
    } catch (err) {
      return describeRequestError(err);
    }
    try {
      if (turn.current === mine) await show(state, mine);
      // It may have changed what the person can see.
      void session.current?.sync();
    } catch (err) {
      // The change itself was made; only the workspace could not be fetched. Making it again would be refused.
      if (turn.current === mine) {
        if (accountId !== null) rememberMember(accountId, state.agency !== null);
        setView({ phase: "failed", message: describeRequestError(err), waiting: session.current });
      }
    }
    return null;
  }, [accountId, api, check, show]);

  const retry = useCallback(() => {
    setView((now) => (now.phase === "failed" ? { phase: "checking", waiting: now.waiting } : now));
    void check(turn.current);
  }, [check]);

  const refresh = useCallback(() => {
    void session.current?.sync();
    if (session.current !== null && Date.now() - checkedAt.current > REFRESH_AFTER_MS) void check(turn.current);
  }, [check]);

  const startAgain = useCallback(() => { void check(turn.current); }, [check]);

  return { view, run, retry, refresh, startAgain };
}

/** Fetches what is new when the person comes back, and asks before they leave with something unsaved. */
function useComingAndGoing(session: SharedSession | null, refresh: () => void): void {
  useEffect(() => {
    if (session === null) return undefined;
    const warn = (event: BeforeUnloadEvent) => {
      if (session.getStatus().unsaved === 0) return;
      void session.sync();
      event.preventDefault();
      event.returnValue = "";
    };
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    window.addEventListener("online", refresh);
    window.addEventListener("beforeunload", warn);
    return () => {
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("online", refresh);
      window.removeEventListener("beforeunload", warn);
    };
  }, [session, refresh]);
}

/** True once something has been awaited for longer than anybody should wait. */
function useIsLate(isWaiting: boolean): boolean {
  const [isLate, setIsLate] = useState(false);
  useEffect(() => {
    if (!isWaiting) return undefined;
    const timer = window.setTimeout(() => setIsLate(true), MAX_WAIT_MS);
    return () => {
      window.clearTimeout(timer);
      setIsLate(false);
    };
  }, [isWaiting]);
  return isLate;
}

function FullPage({ children }: { children: ReactNode }) {
  return <div className="ws-root w-full px-4 md:px-6 py-10" style={{ minHeight: "100vh" }}><div className="mx-auto max-w-2xl">{children}</div></div>;
}

function AccessEnded({ agencyName }: { agencyName: string | null }) {
  return (
    <FullPage>
      <ErrorState message={`You no longer have access to ${agencyName ?? "this agency"}'s workspace.`} actions={<SecondaryButton onClick={() => window.location.reload()}>Open my own workspace</SecondaryButton>}>
        An owner of the agency removed you, or you left it in another window. The agency keeps its clients, listings and reports. If this is a mistake, ask the owner to invite you again.
      </ErrorState>
    </FullPage>
  );
}

/**
 * Coming straight from an agency's workspace, its records are still at hand
 * for a moment. This stands before the pages, so it has let go of them before
 * the first one reads anything.
 */
function OwnBrowserOnly() {
  useEffect(() => { setSharedRecords(null); }, []);
  return null;
}

export default function AgencyAccountProvider({ children }: { children: ReactNode }) {
  const { isOn, getToken } = useAccountService();
  const { isLoaded, user } = useUser();
  const accountId = user?.id ?? null;
  const latestToken = useRef(getToken);
  latestToken.current = getToken;
  const api = useMemo(() => (isOn ? agencyApi(() => latestToken.current()) : null), [isOn]);
  const { view, run, retry, refresh, startAgain } = useAgencyView(accountId, api);
  const session = view.phase === "open" ? view.session : null;
  const { isEnded, isOutdated = false } = useSyncStatus(session);
  useEffect(() => { if (isOutdated) startAgain(); }, [isOutdated, startAgain]);
  const waiting = view.phase === "open" ? null : view.waiting ?? null;
  const { unsaved: waitingChanges } = useSyncStatus(waiting);
  useComingAndGoing(session ?? waiting, refresh);
  useRereadOnReturn(isOn && accountId !== null);

  const isSignInLate = useIsLate(isOn && !isLoaded);

  const value = useMemo<AgencyAccount>(() => (view.phase === "open" ? { state: view.state, session: view.session, problem: view.problem, isRefused: view.isRefused === true, api, run, retry } : OWN_BROWSER), [view, api, run, retry]);

  // Sign-in that never answers (an ad blocker does this) must not hold the page: the pages inside say what is wrong.
  if (!isOn || (isLoaded && accountId === null) || isSignInLate) return <><OwnBrowserOnly /><SettleOwnLists />{children}</>;
  if (view.phase === "failed") {
    return (
      <FullPage>
        <ErrorState message="Your agency's workspace could not be opened." onRetry={retry}>{view.message} {waitingChanges > 0
          ? `${waitingChanges === 1 ? "One change is" : `${waitingChanges} changes are`} not saved yet. Keep this page open and try again.`
          : "Nothing is lost: everything saved is still there."}</ErrorState>
      </FullPage>
    );
  }
  // The pages close, so nothing the person may no longer see stays on the screen.
  if (view.phase === "checking" || isOutdated) return <FullPage><LoadingState label="Opening your workspace" /></FullPage>;
  if (isEnded) return <AccessEnded agencyName={view.state?.agency?.agency_name ?? null} />;
  return (
    <AgencyAccountContext.Provider value={value}>
      <SettleOwnLists />
      {/* Another agency, or none, is another workspace: nothing on screen is carried over. */}
      <PaperAgencyContext.Provider value={view.state?.agency ?? null}>
        <Workspace key={view.session === null ? "own" : view.state?.agency?.id}>{children}</Workspace>
      </PaperAgencyContext.Provider>
    </AgencyAccountContext.Provider>
  );
}

function Workspace({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
