"use client";

/**
 * components/dashboard/useLocalPortfolio.ts
 *
 * The properties this account saved in this browser (rules in lib/localPortfolio.ts),
 * with their rows. Read after mount so the server-rendered page
 * and the first browser render agree.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  MAX_AGENCY_PROPERTIES,
  MAX_LOCAL_PROPERTIES,
  addLocalProperty,
  localPortfolioKey,
  localRow,
  readLocalProperties,
  removeLocalProperty,
  saveError,
  saveErrorText,
  updateLocalProperty,
  writeLocalProperties,
  type LocalPortfolioRow,
  type LocalProperty,
} from "../../lib/localPortfolio";
import { workspaceStorage, type WorkspaceStorage } from "../../lib/agency/workspaceStorage";
import type { PropertyAssumptions } from "../../lib/premiumTypes";
import { useIsShared } from "./agency/AgencyAccountProvider";
import { useAccountId } from "./agency/useAccountId";
import { ASSUMPTION_FIELDS } from "./AssumptionsContext";

/** Announces a change to the other places on this page that list the same properties. */
const LOCAL_CHANGED_EVENT = "evalative:local-properties-changed";

const READ_OPTIONS = { limits: ASSUMPTION_FIELDS };
const NONE: LocalProperty[] = [];
const NOT_KNOWN_YET = "Your account has not loaded yet, so the property was not added. Try again in a moment.";

/** Null when the browser is blocking storage. */
function browserStore(): WorkspaceStorage | null {
  try {
    return typeof window === "undefined" || !window.localStorage ? null : workspaceStorage;
  } catch {
    return null;
  }
}

export interface LocalPortfolio {
  properties: LocalProperty[];
  rows: LocalPortfolioRow[];
  /** Saves a new property. Returns its id, or why it could not be saved. */
  add: (name: string, location: string, assumptions: PropertyAssumptions) => { id: string } | { error: string };
  /** The home as it is now stored; null when the browser refused, and nothing is then changed. */
  update: (id: string, assumptions: PropertyAssumptions) => LocalProperty | null;
  remove: (id: string) => void;
  /** How many the list can hold. */
  most: number;
  /** False when the browser refused to keep the list; it then lasts for this visit only. */
  isKept: boolean;
  /** Whose list it is; undefined until sign-in has said and the list was read. An empty list says nothing before then. */
  ownerId: string | null | undefined;
}

interface OwnedList {
  ownerId: string | null | undefined;
  properties: LocalProperty[];
}

export function useLocalPortfolio(): LocalPortfolio {
  const accountId = useAccountId();
  const [shown, setShown] = useState<OwnedList>({ ownerId: undefined, properties: NONE });
  const [isKept, setIsKept] = useState(true);
  const most = useIsShared() ? MAX_AGENCY_PROPERTIES : MAX_LOCAL_PROPERTIES;
  /** The list as it stands, also between renders: a change starts from what a colleague just added. */
  const latest = useRef(shown);
  const show = useCallback((list: OwnedList) => {
    latest.current = list;
    setShown(list);
  }, []);

  useEffect(() => {
    if (accountId === undefined) return undefined;
    const reload = () => {
      const store = browserStore();
      show({ ownerId: accountId, properties: store ? readLocalProperties(store, accountId, READ_OPTIONS) : NONE });
    };
    reload();
    // Another tab changed the list. Its other writes must not make every view here work again.
    const onStorage = (event: StorageEvent) => {
      if (event.key === localPortfolioKey(accountId) || event.key === null) reload();
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener(LOCAL_CHANGED_EVENT, reload);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(LOCAL_CHANGED_EVENT, reload);
    };
  }, [accountId, show]);

  const replace = useCallback((ownerId: string | null, next: LocalProperty[]) => {
    show({ ownerId, properties: next });
    const store = browserStore();
    const wasKept = store ? writeLocalProperties(store, ownerId, next) : false;
    setIsKept(wasKept);
    // Only a stored list can be re-read; announcing a refused write would undo it here.
    if (wasKept) window.dispatchEvent(new Event(LOCAL_CHANGED_EVENT));
  }, [show]);

  const add = useCallback(
    (name: string, location: string, assumptions: PropertyAssumptions) => {
      const { ownerId, properties } = latest.current;
      if (ownerId === undefined) return { error: NOT_KNOWN_YET };
      const error = saveError(properties, name, most);
      if (error !== null) return { error: saveErrorText(error, most) };
      const seed = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
      const known = new Set(properties.map((property) => property.id));
      const next = addLocalProperty(properties, { name, location, assumptions }, new Date(), seed, most);
      replace(ownerId, next);
      const added = next.find((property) => !known.has(property.id));
      return added ? { id: added.id } : { error: "The property could not be saved." };
    },
    [replace, most],
  );
  const update = useCallback((id: string, assumptions: PropertyAssumptions) => {
    const { ownerId, properties } = latest.current;
    const next = updateLocalProperty(properties, id, assumptions, new Date());
    const store = browserStore();
    // Written first: a refused change must not look saved until the next reload.
    if (!store || ownerId === undefined || !writeLocalProperties(store, ownerId, next)) {
      setIsKept(false);
      return null;
    }
    show({ ownerId, properties: next });
    setIsKept(true);
    window.dispatchEvent(new Event(LOCAL_CHANGED_EVENT));
    return next.find((property) => property.id === id) ?? null;
  }, [show]);
  const remove = useCallback((id: string) => {
    const { ownerId, properties } = latest.current;
    if (ownerId !== undefined) replace(ownerId, removeLocalProperty(properties, id));
  }, [replace]);

  // The list belongs to the account it was read for, never to the one signed in since.
  const isRead = shown.ownerId !== undefined && shown.ownerId === accountId;
  const properties = isRead ? shown.properties : NONE;
  const rows = useMemo(() => properties.map(localRow), [properties]);
  return { properties, rows, add, update, remove, most, isKept, ownerId: isRead ? accountId : undefined };
}
