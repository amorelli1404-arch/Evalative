/**
 * lib/checkedFigures.ts
 *
 * Figures of a property the agent looked at and said are right, although they
 * equal the ones Evalative started with: a 30-year loan, or no HOA fee. Each
 * is kept with its value, so changing the figure takes the word back.
 */

import { checkedFiguresKey } from "./personalSlots";
import { DEFAULT_ASSUMPTIONS, type PropertyAssumptions } from "./premiumTypes";

export type FigureKey = keyof PropertyAssumptions;
export type CheckedFigures = Readonly<Partial<Record<FigureKey, number>>>;

const KEYS = Object.keys(DEFAULT_ASSUMPTIONS) as FigureKey[];

export function readCheckedFigures(store: Pick<Storage, "getItem">, propertyId: string): CheckedFigures {
  try {
    const stored: unknown = JSON.parse(store.getItem(checkedFiguresKey(propertyId)) ?? "null");
    if (typeof stored !== "object" || stored === null) return {};
    const values = stored as Record<string, unknown>;
    return Object.fromEntries(KEYS.flatMap((key) => (typeof values[key] === "number" && Number.isFinite(values[key]) ? [[key, values[key]]] : [])));
  } catch {
    return {};
  }
}

/** Adds the figures as they stand now. Null when the browser refused to keep them. */
export function checkFigures(store: Pick<Storage, "getItem" | "setItem">, propertyId: string, keys: readonly FigureKey[], assumptions: PropertyAssumptions): CheckedFigures | null {
  const next = { ...readCheckedFigures(store, propertyId), ...Object.fromEntries(keys.map((key) => [key, assumptions[key]])) };
  try {
    store.setItem(checkedFiguresKey(propertyId), JSON.stringify(next));
    return next;
  } catch {
    return null;
  }
}
