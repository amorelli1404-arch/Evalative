"use client";

/**
 * components/dashboard/useLocalPortfolio.ts
 *
 * The properties saved in this browser (rules in lib/localPortfolio.ts),
 * with their rows. Read after mount so the server-rendered page
 * and the first browser render agree.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  SAVE_ERROR_COPY,
  LOCAL_PORTFOLIO_KEY,
  addLocalProperty,
  localRow,
  readLocalProperties,
  removeLocalProperty,
  saveError,
  updateLocalProperty,
  writeLocalProperties,
  type LocalPortfolioRow,
  type LocalProperty,
} from "../../lib/localPortfolio";
import type { PropertyAssumptions } from "../../lib/premiumTypes";
import { ASSUMPTION_FIELDS } from "./AssumptionsContext";

/** Announces a change to the other places on this page that list the same properties. */
const LOCAL_CHANGED_EVENT = "evalative:local-properties-changed";

const READ_OPTIONS = { limits: ASSUMPTION_FIELDS };

function browserStore(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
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
  /** False when the browser refused to keep the list; it then lasts for this visit only. */
  isKept: boolean;
}

export function useLocalPortfolio(): LocalPortfolio {
  const [properties, setProperties] = useState<LocalProperty[]>([]);
  const [isKept, setIsKept] = useState(true);

  useEffect(() => {
    const reload = () => {
      const store = browserStore();
      if (store) setProperties(readLocalProperties(store, READ_OPTIONS));
    };
    reload();
    // Another tab changed the list. Its other writes must not make every view here work again.
    const onStorage = (event: StorageEvent) => {
      if (event.key === LOCAL_PORTFOLIO_KEY || event.key === null) reload();
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener(LOCAL_CHANGED_EVENT, reload);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(LOCAL_CHANGED_EVENT, reload);
    };
  }, []);

  const replace = useCallback((next: LocalProperty[]) => {
    setProperties(next);
    const store = browserStore();
    const wasKept = store ? writeLocalProperties(store, next) : false;
    setIsKept(wasKept);
    // Only a stored list can be re-read; announcing a refused write would undo it here.
    if (wasKept) window.dispatchEvent(new Event(LOCAL_CHANGED_EVENT));
  }, []);

  const add = useCallback(
    (name: string, location: string, assumptions: PropertyAssumptions) => {
      const error = saveError(properties, name);
      if (error !== null) return { error: SAVE_ERROR_COPY[error] };
      const seed = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
      const next = addLocalProperty(properties, { name, location, assumptions }, new Date(), seed);
      replace(next);
      const known = new Set(properties.map((property) => property.id));
      const added = next.find((property) => !known.has(property.id));
      return added ? { id: added.id } : { error: "The property could not be saved." };
    },
    [properties, replace],
  );
  const update = useCallback((id: string, assumptions: PropertyAssumptions) => {
    const next = updateLocalProperty(properties, id, assumptions, new Date());
    const store = browserStore();
    // Written first: a refused change must not look saved until the next reload.
    if (!store || !writeLocalProperties(store, next)) {
      setIsKept(false);
      return null;
    }
    setProperties(next);
    setIsKept(true);
    window.dispatchEvent(new Event(LOCAL_CHANGED_EVENT));
    return next.find((property) => property.id === id) ?? null;
  }, [properties]);
  const remove = useCallback((id: string) => void replace(removeLocalProperty(properties, id)), [properties, replace]);

  const rows = useMemo(() => properties.map(localRow), [properties]);
  return { properties, rows, add, update, remove, isKept };
}
