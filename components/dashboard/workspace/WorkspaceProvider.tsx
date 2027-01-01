"use client";

/**
 * components/dashboard/workspace/WorkspaceProvider.tsx
 *
 * What every part of the workspace shares besides the open property's
 * figures: the user's arrangement (lib/workspacePrefs.ts), their properties
 * as one list of records (lib/propertyRecords.ts) and the command menu.
 *
 * The arrangement is read after mount, so the server's page and the first
 * browser render agree. The value is memoised and holds no assumption, so
 * dragging a slider does not re-render the sidebar.
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { accountMessage, accountStatus, type AccountMessage, type AccountStatus } from "../../../lib/accountAccess";
import { readConfirmedFigures, type ConfirmedFigures } from "../../../lib/enteredFigures";
import { isLocalId, matchesSaved, readLocalProperties } from "../../../lib/localPortfolio";
import { clearOwnDraft, readOwnDraft, withMemoryFallback, writeOwnDraft } from "../../../lib/ownDraft";
import { readPropertyFacts, type EnteredFacts } from "../../../lib/propertyFacts";
import { buildPropertyRecords, ownRecords, recordPortfolioValues, type PropertyRecord } from "../../../lib/propertyRecords";
import { readValuationHistory, writeValuationHistory, type ValuationHistory } from "../../../lib/valuationHistory";
import { DEFAULT_PREFS, WORKSPACE_PREFS_KEY, overStored, parsePrefs, type WorkspacePrefs } from "../../../lib/workspacePrefs";
import { withAgentWhereShared } from "../../../lib/agency/workScope";
import { findStoredHome } from "../../../lib/agency/ownLists";
import { withClientNames } from "../../../lib/clients";
import type { PropertyAssumptions } from "../../../lib/premiumTypes";
import type { PortfolioSummary } from "../../../lib/api/client";
import { ASSUMPTION_FIELDS, useAssumptions } from "../AssumptionsContext";
import { useAgency } from "../agency/AgencyProvider";
import { useClientPeople } from "../agency/useWorkScope";
import { useLocalPortfolio } from "../useLocalPortfolio";
import { browserStore } from "../usePersistedAssumptions";
import { FACTS_CHANGED_EVENT, factStore } from "../usePropertyFacts";
import { useNotificationsSource, usePortfolioSource, usePropertiesSource } from "../usePropertyData";
import { useMissingHomes } from "./useMissingHomes";

export type CommandScope = "all" | "properties";

export interface WorkspaceValue {
  prefs: WorkspacePrefs;
  updatePrefs: (change: (current: WorkspacePrefs) => WorkspacePrefs) => void;
  /** Account properties and the ones kept in this browser. Never sample properties. */
  records: PropertyRecord[];
  /** The account's portfolio totals; null until they have really loaded. */
  portfolio: PortfolioSummary | null;
  isLoading: boolean;
  /** The account's properties could not be read. Ones kept in this browser are still listed. */
  isAccountUnavailable: boolean;
  /** Why, and whether an earlier list is still being shown: a service that is not switched on is not a failed request. */
  accountStatus: AccountStatus;
  /** Whether a property can be added by address. An address that cannot be looked up is not asked for. */
  canConnect: boolean;
  /** What to tell the user about it; null when all is well. Shown by ../AccountNotice. */
  accountMessage: AccountMessage | null;
  /** Settles once both have answered; a failed reload is not thrown. */
  refresh: () => Promise<void>;
  /** Something that was not saved, said wherever the user is by now; null when there is nothing to say. */
  saveProblem: string | null;
  setSaveProblem: (problem: string | null) => void;
  /**
   * Makes a property the one the workspace has open. Null opens the sample
   * property. Unsaved changes to a browser-kept property are set aside and
   * come back when it is opened again.
   */
  openRecord: (id: string | null) => void;
  /** Goes back to the sample property if this one is still the one open, whichever page is showing by then. */
  closeRecord: (id: string) => void;
  /** Says the figures on screen are now this browser-kept property's, after saving them under it. */
  adoptOwnRecord: (id: string) => void;
  commandScope: CommandScope | null;
  setCommandScope: (scope: CommandScope | null) => void;
}

const WorkspaceContext = createContext<WorkspaceValue | null>(null);

export function useWorkspace(): WorkspaceValue {
  const value = useContext(WorkspaceContext);
  if (value === null) throw new Error("useWorkspace must be used inside WorkspaceProvider");
  return value;
}

const NO_HISTORY: ValuationHistory = [];
const DRAFT_OPTIONS = { limits: ASSUMPTION_FIELDS };

/** Where unsaved changes to browser-kept properties are set aside; use this same store to clear one. */
export const ownDraftStore = withMemoryFallback(factStore);

function readFacts(id: string): EnteredFacts {
  return readPropertyFacts(factStore, id, new Date().getFullYear());
}

const readConfirmed = (id: string): ConfirmedFigures => readConfirmedFigures(factStore, id);

function usePrefs() {
  const [prefs, setPrefs] = useState<WorkspacePrefs>(DEFAULT_PREFS);
  const latest = useRef(prefs);
  const show = useCallback((next: WorkspacePrefs) => {
    latest.current = next;
    setPrefs(next);
  }, []);

  useEffect(() => {
    const load = () => {
      try {
        show(parsePrefs(browserStore.getItem(WORKSPACE_PREFS_KEY)));
      } catch {
        // Storage is blocked: the arrangement lasts for this visit only.
      }
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === WORKSPACE_PREFS_KEY) load();
    };
    load();
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [show]);

  const updatePrefs = useCallback((change: (current: WorkspacePrefs) => WorkspacePrefs) => {
    const next = change(latest.current);
    show(next);
    try {
      browserStore.setItem(WORKSPACE_PREFS_KEY, overStored(browserStore.getItem(WORKSPACE_PREFS_KEY), next));
    } catch {
      // Same as above: still applied on screen.
    }
  }, [show]);

  return { prefs, updatePrefs };
}

/** The browser-kept property whose figures sit in the sample workspace. */
const OPEN_OWN_KEY = "evalative.workspace.openOwn.v1";

/** The saved version of it those figures were last seen beside, as id and time. */
const SEEN_SAVED_KEY = "evalative.workspace.openOwnSeen.v1";
const seenMark = (id: string, savedAt: string): string => `${id}|${savedAt}`;

function readSeenMark(): string | null {
  try {
    return browserStore.getItem(SEEN_SAVED_KEY);
  } catch {
    return null;
  }
}

/**
 * The property belongs to another account in this browser. What they changed
 * in it and did not save is set aside for when they open it again.
 */
function setAsideForOwner(id: string, assumptions: PropertyAssumptions): void {
  try {
    const home = findStoredHome(window.localStorage, Object.keys(window.localStorage), id);
    const mark = readSeenMark();
    if (home !== null && (mark === null || mark === seenMark(home.id, home.savedAt))) writeOwnDraft(ownDraftStore, home, assumptions);
  } catch {
    // Storage is blocked: nothing of theirs was kept either.
  }
}

/**
 * Remembered by id: two properties can hold the same figures, and editing one
 * must not make it stop being the open one.
 */
function useOpenOwnId() {
  const [ownId, setOwnId] = useState<string | null>(null);
  useEffect(() => {
    try {
      setOwnId(browserStore.getItem(OPEN_OWN_KEY));
    } catch {
      // Storage is blocked: nothing was remembered.
    }
  }, []);
  const rememberOwnId = useCallback((id: string | null) => {
    setOwnId(id);
    try {
      if (id === null) factStore.removeItem(OPEN_OWN_KEY);
      else browserStore.setItem(OPEN_OWN_KEY, id);
    } catch {
      // Still right for this visit.
    }
  }, []);
  return { ownId, rememberOwnId };
}

/** Counts up when the user edits a property's own details, so the records are read again. */
function useFactsVersion(): number {
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const bump = () => setVersion((current) => current + 1);
    window.addEventListener(FACTS_CHANGED_EVENT, bump);
    return () => window.removeEventListener(FACTS_CHANGED_EVENT, bump);
  }, []);
  return version;
}

export default function WorkspaceProvider({ children }: { children: ReactNode }) {
  const { prefs, updatePrefs } = usePrefs();
  const { assumptions, applyAssumptions, resetAssumptions, connectedProperty } = useAssumptions();
  const { propertyId, open, disconnect } = connectedProperty;
  const properties = usePropertiesSource();
  const portfolioSource = usePortfolioSource();
  const notifications = useNotificationsSource({ limit: 20 });
  const own = useLocalPortfolio();
  const { clients } = useAgency();
  const { agentOf } = useClientPeople();
  // Two agents can each have a client of one name.
  const namedClients = useMemo(() => withAgentWhereShared(clients, agentOf), [clients, agentOf]);
  const { ownId, rememberOwnId } = useOpenOwnId();
  const factsVersion = useFactsVersion();
  const [history, setHistory] = useState<ValuationHistory>(NO_HISTORY);
  const [saveProblem, setSaveProblem] = useState<string | null>(null);
  const [commandScope, setCommandScope] = useState<CommandScope | null>(null);
  /** A browser-kept property (or the sample, null) on its way in; see the effect below. */
  const [pending, setPending] = useState<{ ownId: string | null } | null>(null);

  const saved = properties.liveProperties;
  const portfolio = portfolioSource.source === "live" ? portfolioSource.data ?? null : null;
  const notices = notifications.data?.notifications;
  // While another one is being opened, the remembered id is already out of date.
  const activeOwnId = propertyId === null && pending === null && own.properties.some((property) => property.id === ownId) ? ownId : null;
  // The second half covers figures opened before the id was remembered.
  const isSampleReplaced = ownId !== null || own.properties.some((property) => matchesSaved(property, assumptions));

  const accountRecords = useMemo(
    () => (saved ? buildPropertyRecords({ properties: saved, portfolio, activePropertyId: propertyId, history, notifications: notices ?? [], factsOf: readFacts }) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- factsVersion says when the stored details behind readFacts changed
    [saved, portfolio, propertyId, history, notices, factsVersion],
  );
  const records = useMemo(
    () => withClientNames([...accountRecords, ...ownRecords(own.rows, activeOwnId, readFacts, readConfirmed)], namedClients),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- as above
    [accountRecords, own.rows, activeOwnId, namedClients, factsVersion],
  );

  // Remember today's values, so the next visit can say how they moved.
  useEffect(() => {
    const known = readValuationHistory(browserStore);
    const updated = recordPortfolioValues(known, accountRecords);
    if (updated !== known) writeValuationHistory(browserStore, updated);
    setHistory((current) => (JSON.stringify(current) === JSON.stringify(updated) ? current : updated));
  }, [accountRecords]);

  // The provider's own functions change with every edit; the latest are called through a ref.
  const ownSavedAt = own.properties.find((property) => property.id === ownId)?.savedAt ?? null;
  const latest = { open, disconnect, propertyId, assumptions, ownId, ownSavedAt, refreshProperties: properties.refresh, refreshPortfolio: portfolioSource.refresh };
  const actions = useRef(latest);
  actions.current = latest;

  // A property can be saved over while an account property is open; the figures in the
  // sample workspace are then old. The mark is stored, so a reload in between does not hide it.
  const seen = useRef<string | null>(null);
  const isSlotCurrent = useCallback(() => {
    const { ownId: id, ownSavedAt: savedAt } = actions.current;
    const mark = seen.current ?? readSeenMark();
    if (id === null || savedAt === null || mark === null || !mark.startsWith(`${id}|`)) return true;
    return mark === seenMark(id, savedAt);
  }, []);

  // A property kept in this browser opens in the sample workspace, so its figures
  // never overwrite a connected property's: leave that one first, then apply.
  // The one being left has its unsaved changes set aside; they are put back when it returns.
  // Opening the sample again puts its own figures back if a property had replaced them.
  useEffect(() => {
    if (pending === null || propertyId !== null) return;
    setPending(null);
    const leaving = ownId === pending.ownId ? undefined : own.properties.find((property) => property.id === ownId);
    if (leaving && isSlotCurrent()) writeOwnDraft(ownDraftStore, leaving, actions.current.assumptions);
    if (pending.ownId === null) {
      if (isSampleReplaced) resetAssumptions();
      rememberOwnId(null);
      return;
    }
    const target = own.properties.find((property) => property.id === pending.ownId);
    if (!target) return;
    applyAssumptions(readOwnDraft(ownDraftStore, target, DRAFT_OPTIONS) ?? target.assumptions);
    rememberOwnId(target.id);
  }, [pending, propertyId, ownId, own.properties, isSampleReplaced, isSlotCurrent, applyAssumptions, resetAssumptions, rememberOwnId]);

  // Leaving an account property by any route brings the sample workspace back, so its figures are checked here:
  // a home removed meanwhile must not show as the sample, and one saved over must show what was saved.
  const wasConnected = useRef(false);
  useEffect(() => {
    if (propertyId !== null) {
      wasConnected.current = true;
      return;
    }
    const hasJustLeft = wasConnected.current;
    wasConnected.current = false;
    if (pending !== null || ownId === null) return;
    const home = own.properties.find((property) => property.id === ownId);
    if (home) {
      if (hasJustLeft && !isSlotCurrent()) applyAssumptions(readOwnDraft(ownDraftStore, home, DRAFT_OPTIONS) ?? home.assumptions);
      return;
    }
    // The list is read after mount: only the stored one can say that the home is gone.
    const isRemoved = own.ownerId !== undefined && own.isKept && !readLocalProperties(browserStore, own.ownerId, DRAFT_OPTIONS).some((property) => property.id === ownId);
    if (!isRemoved) return;
    setAsideForOwner(ownId, actions.current.assumptions);
    resetAssumptions();
    rememberOwnId(null);
  }, [propertyId, pending, ownId, own.properties, own.ownerId, own.isKept, isSlotCurrent, applyAssumptions, resetAssumptions, rememberOwnId]);
  // After the effects above, which still need to know what was seen before.
  useEffect(() => {
    if (propertyId !== null || ownId === null || ownSavedAt === null) return;
    seen.current = seenMark(ownId, ownSavedAt);
    try {
      browserStore.setItem(SEEN_SAVED_KEY, seen.current);
    } catch {
      // Still right for this visit.
    }
  }, [propertyId, ownId, ownSavedAt]);

  const openRecord = useCallback((id: string | null) => {
    const current = actions.current;
    if (id !== null && !isLocalId(id)) {
      setPending(null);
      if (id !== current.propertyId) current.open(id);
      return;
    }
    if (current.propertyId !== null) current.disconnect();
    // Its figures, saved or not, are still in the sample workspace: reapplying the saved ones would lose the changes.
    const isStillThere = id !== null && id === current.ownId && isSlotCurrent();
    setPending(isStillThere ? null : { ownId: id });
  }, [isSlotCurrent]);
  const closeRecord = useCallback((id: string) => {
    if (actions.current.propertyId === id) openRecord(null);
  }, [openRecord]);
  const adoptOwnRecord = useCallback((id: string) => {
    // The figures on screen are saved under this property now, so neither it nor the one they came from has changes waiting.
    const previousId = actions.current.ownId;
    if (previousId !== null) clearOwnDraft(ownDraftStore, previousId);
    clearOwnDraft(ownDraftStore, id);
    rememberOwnId(id);
  }, [rememberOwnId]);
  const refresh = useCallback(async () => {
    // A failure here is not lost: it comes back through the hooks' own error values.
    await Promise.allSettled([actions.current.refreshProperties(), actions.current.refreshPortfolio()]);
  }, []);

  useMissingHomes(saved, refresh);

  const isAccountUnavailable = saved === undefined && Boolean(properties.liveError);
  const isLoading = properties.isLoading && saved === undefined && !isAccountUnavailable;
  const status = accountStatus({
    propertiesError: properties.liveError,
    propertyCount: saved?.length ?? null,
    portfolioError: portfolioSource.liveError,
    hasPortfolio: portfolio !== null,
  });
  const accountError = properties.liveError ?? portfolioSource.liveError;
  const message = useMemo(() => accountMessage(status, accountError), [status, accountError]);
  const value = useMemo<WorkspaceValue>(
    () => ({ prefs, updatePrefs, records, portfolio, isLoading, isAccountUnavailable, accountStatus: status, canConnect: status !== "notSwitchedOn", accountMessage: message, refresh, saveProblem, setSaveProblem, openRecord, closeRecord, adoptOwnRecord, commandScope, setCommandScope }),
    [prefs, updatePrefs, records, portfolio, isLoading, isAccountUnavailable, status, message, refresh, saveProblem, openRecord, closeRecord, adoptOwnRecord, commandScope],
  );
  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}
