"use client";

/**
 * components/dashboard/useLocalPortfolio.ts
 *
 * The properties saved in this browser (rules in lib/localPortfolio.ts),
 * with their rows and totals. Read after mount so the server-rendered page
 * and the first browser render agree.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  SAVE_ERROR_COPY,
  addLocalProperty,
  localRow,
  localTotals,
  readLocalProperties,
  removeLocalProperty,
  saveError,
  updateLocalProperty,
  writeLocalProperties,
  type LocalPortfolioRow,
  type LocalPortfolioTotals,
  type LocalProperty,
} from "../../lib/localPortfolio";
import type { PropertyAssumptions } from "../../lib/premiumTypes";
import { ASSUMPTION_FIELDS } from "./AssumptionsContext";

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
  totals: LocalPortfolioTotals;
  /** Saves a new property. Returns why it could not be saved, or null. */
  add: (name: string, location: string, assumptions: PropertyAssumptions) => string | null;
  update: (id: string, assumptions: PropertyAssumptions) => void;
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
    // Fires when another tab changes the list.
    window.addEventListener("storage", reload);
    return () => window.removeEventListener("storage", reload);
  }, []);

  const replace = useCallback((next: LocalProperty[]) => {
    setProperties(next);
    const store = browserStore();
    setIsKept(store ? writeLocalProperties(store, next) : false);
  }, []);

  const add = useCallback(
    (name: string, location: string, assumptions: PropertyAssumptions) => {
      const error = saveError(properties, name);
      if (error !== null) return SAVE_ERROR_COPY[error];
      const seed = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
      replace(addLocalProperty(properties, { name, location, assumptions }, new Date(), seed));
      return null;
    },
    [properties, replace],
  );
  const update = useCallback((id: string, assumptions: PropertyAssumptions) => replace(updateLocalProperty(properties, id, assumptions, new Date())), [properties, replace]);
  const remove = useCallback((id: string) => replace(removeLocalProperty(properties, id)), [properties, replace]);

  const rows = useMemo(() => properties.map(localRow), [properties]);
  const totals = useMemo(() => localTotals(rows), [rows]);
  return { properties, rows, totals, add, update, remove, isKept };
}
