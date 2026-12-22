/**
 * lib/enteredFigures.ts
 *
 * Which figures of a browser-kept home are really the user's. This is the
 * one rule every view uses. A home always holds a full set of figures, so
 * one nobody entered still has the model's starting value: a figure equal to
 * it counts as not entered, unless the user typed exactly that value. Those
 * are noted beside the home. Each figure is judged on its own: a rent that
 * was entered says nothing about the price.
 */

import { confirmedFiguresKey } from "./personalSlots";
import { DEFAULT_ASSUMPTIONS, type PropertyAssumptions } from "./premiumTypes";

const CONFIRMABLE_FIGURES = ["homeValue", "monthlyRent", "downPaymentPercent", "livingAreaSqft"] as const;
export type ConfirmableFigure = (typeof CONFIRMABLE_FIGURES)[number];
/** Figures the user typed that happen to equal the starting one. */
export type ConfirmedFigures = readonly ConfirmableFigure[];

const NONE: ConfirmedFigures = [];

export function isFigureEntered(key: ConfirmableFigure, value: number | null, confirmed: ConfirmedFigures = NONE): boolean {
  return value !== null && (value !== DEFAULT_ASSUMPTIONS[key] || confirmed.includes(key));
}

export interface EnteredFigures {
  price: boolean;
  rent: boolean;
  /** How much is owed. A rate or a term alone does not say that. */
  loan: boolean;
  area: boolean;
}

export function enteredFigures(assumptions: PropertyAssumptions, confirmed: ConfirmedFigures = NONE): EnteredFigures {
  const isEntered = (key: ConfirmableFigure) => isFigureEntered(key, assumptions[key], confirmed);
  return {
    price: isEntered("homeValue") && assumptions.homeValue > 0,
    rent: isEntered("monthlyRent") && assumptions.monthlyRent > 0,
    loan: isEntered("downPaymentPercent"),
    area: isEntered("livingAreaSqft") && assumptions.livingAreaSqft > 0,
  };
}

/** The starting figures a result on this home's price and rent rests on. */
export type StartingFigure = "price" | "rent";
export function startingFiguresIn(assumptions: PropertyAssumptions, confirmed?: ConfirmedFigures): StartingFigure[] {
  const known = enteredFigures(assumptions, confirmed);
  return [...(known.price ? [] : (["price"] as const)), ...(known.rent ? [] : (["rent"] as const))];
}

export type ConfirmedChange = Record<ConfirmableFigure, boolean>;

/** The same notes as a full change, to copy them to a home or to put them back. */
export function asChange(confirmed: ConfirmedFigures): ConfirmedChange {
  return Object.fromEntries(CONFIRMABLE_FIGURES.map((key) => [key, confirmed.includes(key)])) as ConfirmedChange;
}

/**
 * The notes to keep when the figures on screen are saved. Only a figure equal
 * to the starting one needs a note: it gets one when it was typed since it was
 * last loaded, or when the home on screen already had one for that same value.
 * A reset is not typing, so it leaves none.
 */
export function notesWhenSaved(
  figures: PropertyAssumptions,
  source: { figures: PropertyAssumptions; confirmed: ConfirmedFigures } | null,
  wasTyped: (key: ConfirmableFigure) => boolean,
  wasReset = false,
): ConfirmedChange {
  const isKept = (key: ConfirmableFigure) => !wasReset && source !== null && source.confirmed.includes(key) && source.figures[key] === figures[key];
  return asChange(CONFIRMABLE_FIGURES.filter((key) => figures[key] === DEFAULT_ASSUMPTIONS[key] && (wasTyped(key) || isKept(key))));
}

export function readConfirmedFigures(store: Pick<Storage, "getItem">, propertyId: string): ConfirmedFigures {
  try {
    const stored: unknown = JSON.parse(store.getItem(confirmedFiguresKey(propertyId)) ?? "null");
    return Array.isArray(stored) ? CONFIRMABLE_FIGURES.filter((key) => stored.includes(key)) : NONE;
  } catch {
    return NONE;
  }
}

/** Notes or forgets the named figures and leaves the others. False when the browser refused. */
export function confirmFigures(store: Pick<Storage, "getItem" | "setItem">, propertyId: string, change: Partial<Record<ConfirmableFigure, boolean>>): boolean {
  const known = readConfirmedFigures(store, propertyId);
  const next = CONFIRMABLE_FIGURES.filter((key) => change[key] ?? known.includes(key));
  if (next.length === known.length && next.every((key) => known.includes(key))) return true;
  try {
    store.setItem(confirmedFiguresKey(propertyId), JSON.stringify(next));
    return true;
  } catch {
    return false;
  }
}
