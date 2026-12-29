/** lib/profit/money.ts: whole cents to and from what is read and typed. */

import { readAmount } from "../listings";

const MAX_CENTS = 100_000_000_000;
const CENTS = 100;

/** "$12,345" or "$12,345.67"; a loss is "−$250". */
export function centsText(cents: number): string {
  const text = Math.abs(cents / CENTS).toLocaleString("en-US", { minimumFractionDigits: cents % CENTS === 0 ? 0 : 2, maximumFractionDigits: 2 });
  return `${cents < 0 ? "−" : ""}$${text}`;
}

/** What a field shows for a saved amount: "12,345.67", and nothing for one that was not entered. */
export const centsDraft = (cents: number | null): string => (cents === null ? "" : centsText(cents).slice(1));

/** Null when nothing was typed, undefined when it is no amount of dollars and cents. */
export function readCents(text: string): number | null | undefined {
  const typed = readAmount(text, "$");
  if (typed === null || typed === undefined) return typed;
  const cents = Math.round(typed * CENTS);
  return Math.abs(typed * CENTS - cents) < 1e-4 && cents >= 0 && cents <= MAX_CENTS ? cents : undefined;
}

/** From 0 to 100 with three decimals at most. */
export function readPercent(text: string): number | null | undefined {
  const typed = readAmount(text, "%");
  if (typed === null || typed === undefined) return typed;
  return typed >= 0 && typed <= 100 && Math.round(typed * 1000) / 1000 === typed ? typed : undefined;
}
