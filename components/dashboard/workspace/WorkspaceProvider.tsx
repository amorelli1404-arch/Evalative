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
import { isLocalId, matchesSaved } from "../../../lib/localPortfolio";
import { readPropertyFacts, type EnteredFacts } from "../../../lib/propertyFacts";
import { buildPropertyRecords, ownRecords, recordPortfolioValues, type PropertyRecord } from "../../../lib/propertyRecords";
import { readValuationHistory, writeValuationHistory, type ValuationHistory } from "../../../lib/valuationHistory";
import { DEFAULT_PREFS, WORKSPACE_PREFS_KEY, parsePrefs, type WorkspacePrefs } from "../../../lib/workspacePrefs";
import type { PortfolioSummary } from "../../../lib/api/client";
import { useAssumptions } from "../AssumptionsContext";
import { useLocalPortfolio } from "../useLocalPortfolio";
import { browserStore } from "../usePersistedAssumptions";
import { FACTS_CHANGED_EVENT, factStore } from "../usePropertyFacts";
import { useNotificationsSource, usePortfolioSource, usePropertiesSource } from "../usePropertyData";

export type CommandScope = "all" | "properties";

export interface WorkspaceValue {
  prefs: WorkspacePrefs;
  updatePrefs: (change: (current: WorkspacePrefs) => WorkspacePrefs) => void;
  /** Account properties and the ones kept in this browser. Never demo homes. */
  records: PropertyRecord[];
  /** The account's portfolio totals; null until they have really loaded. */
  portfolio: PortfolioSummary | null;
  isLoading: boolean;
  /** The account's properties could not be read. Ones kept in this browser are still listed. */
  isAccountUnavailable: boolean;
  refresh: () => void;
  /** Makes a property the one the workspace has open. Null opens the sample property. */
  openRecord: (id: string | null) => void;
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

function readFacts(id: string): EnteredFacts {
  return readPropertyFacts(factStore, id, new Date().getFullYear());
}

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
      browserStore.setItem(WORKSPACE_PREFS_KEY, JSON.stringify(next));
    } catch {
      // Same as above: still applied on screen.
    }
  }, [show]);

  return { prefs, updatePrefs };
}

/** The browser-kept property whose figures sit in the sample workspace. */
const OPEN_OWN_KEY = "evalative.workspace.openOwn.v1";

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
  const { ownId, rememberOwnId } = useOpenOwnId();
  const factsVersion = useFactsVersion();
  const [history, setHistory] = useState<ValuationHistory>(NO_HISTORY);
  const [commandScope, setCommandScope] = useState<CommandScope | null>(null);

  const saved = properties.liveProperties;
  const portfolio = portfolioSource.source === "live" ? portfolioSource.data ?? null : null;
  const notices = notifications.data?.notifications;
  const activeOwnId = propertyId === null && own.properties.some((property) => property.id === ownId) ? ownId : null;
  // The second half covers figures opened before the id was remembered.
  const isSampleReplaced = ownId !== null || own.properties.some((property) => matchesSaved(property, assumptions));

  const accountRecords = useMemo(
    () => (saved ? buildPropertyRecords({ properties: saved, portfolio, activePropertyId: propertyId, history, notifications: notices ?? [], factsOf: readFacts }) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- factsVersion says when the stored details behind readFacts changed
    [saved, portfolio, propertyId, history, notices, factsVersion],
  );
  const records = useMemo(() => [...accountRecords, ...ownRecords(own.rows, activeOwnId)], [accountRecords, own.rows, activeOwnId]);

  // Remember today's values, so the next visit can say how they moved.
  useEffect(() => {
    const known = readValuationHistory(browserStore);
    const updated = recordPortfolioValues(known, accountRecords);
    if (updated !== known) writeValuationHistory(browserStore, updated);
    setHistory((current) => (JSON.stringify(current) === JSON.stringify(updated) ? current : updated));
  }, [accountRecords]);

  // A property kept in this browser opens in the sample workspace, so its figures
  // never overwrite a connected property's: leave that one first, then apply.
  // Opening the sample again puts its own figures back if a property had replaced them.
  const [pending, setPending] = useState<{ ownId: string | null } | null>(null);
  useEffect(() => {
    if (pending === null || propertyId !== null) return;
    setPending(null);
    if (pending.ownId === null) {
      if (isSampleReplaced) resetAssumptions();
      rememberOwnId(null);
      return;
    }
    const target = own.properties.find((property) => property.id === pending.ownId);
    if (!target) return;
    applyAssumptions(target.assumptions);
    rememberOwnId(target.id);
  }, [pending, propertyId, own.properties, isSampleReplaced, applyAssumptions, resetAssumptions, rememberOwnId]);

  // The provider's own functions change with every edit; the latest are called through a ref.
  const actions = useRef({ open, disconnect, propertyId, refreshProperties: properties.refresh, refreshPortfolio: portfolioSource.refresh });
  actions.current = { open, disconnect, propertyId, refreshProperties: properties.refresh, refreshPortfolio: portfolioSource.refresh };

  const openRecord = useCallback((id: string | null) => {
    const current = actions.current;
    if (id !== null && !isLocalId(id)) {
      setPending(null);
      if (id !== current.propertyId) current.open(id);
      return;
    }
    if (current.propertyId !== null) current.disconnect();
    setPending({ ownId: id });
  }, []);
  const refresh = useCallback(() => {
    void actions.current.refreshProperties();
    void actions.current.refreshPortfolio();
  }, []);

  const isAccountUnavailable = saved === undefined && Boolean(properties.liveError);
  const isLoading = properties.isLoading && saved === undefined && !isAccountUnavailable;
  const value = useMemo<WorkspaceValue>(
    () => ({ prefs, updatePrefs, records, portfolio, isLoading, isAccountUnavailable, refresh, openRecord, adoptOwnRecord: rememberOwnId, commandScope, setCommandScope }),
    [prefs, updatePrefs, records, portfolio, isLoading, isAccountUnavailable, refresh, openRecord, rememberOwnId, commandScope],
  );
  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}
