/**
 * lib/renovationProjects/input.ts
 *
 * Reads what the user types into a dollar or date field. A value that
 * cannot be used comes back with a reason, so a field can say so instead of
 * quietly changing or dropping what was typed.
 */

import { parseCalendarDate } from "../sourceMeta";
import { PROJECT_LIMITS } from "./types";

export type FieldReading<T> = { ok: true; value: T | null } | { ok: false; problem: string };

const AMOUNT_PATTERN = /^(\d{1,3}(,\d{3})+|\d+)(\.\d{0,2})?$/;
const MONTHS_PER_YEAR = 12;

/** "12,500", "$12500" and "12500.50" are amounts; empty means not entered. */
export function readAmount(text: string): FieldReading<number> {
  const trimmed = text.trim().replace(/^\$\s*/, "");
  if (trimmed === "") return { ok: true, value: null };
  if (trimmed.startsWith("-") || trimmed.startsWith("−")) return { ok: false, problem: "Enter an amount of zero or more." };
  if (!AMOUNT_PATTERN.test(trimmed)) return { ok: false, problem: "Enter a dollar amount, for example 12,500." };
  const value = Number(trimmed.replace(/,/g, ""));
  return isAmount(value) ? { ok: true, value } : { ok: false, problem: "Enter an amount of $100 million or less." };
}

export function isAmount(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= PROJECT_LIMITS.amount;
}

/** The text a dollar field shows for a stored amount. */
export function formatAmountDraft(value: number | null): string {
  if (value === null) return "";
  return value.toLocaleString("en-US", { minimumFractionDigits: Number.isInteger(value) ? 0 : 2, maximumFractionDigits: 2 });
}

const daysInMonth = (year: number, month: number): number =>
  new Date(Date.UTC(month === MONTHS_PER_YEAR ? year + 1 : year, month % MONTHS_PER_YEAR, 0)).getUTCDate();

/** A real calendar day written YYYY-MM-DD, inside the years a project can cover. */
export function isDay(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = parseCalendarDate(value);
  if (date === null || date.year < PROJECT_LIMITS.minYear || date.year > PROJECT_LIMITS.maxYear) return false;
  return date.day <= daysInMonth(date.year, date.month);
}

export function readDay(text: string): FieldReading<string> {
  if (text === "") return { ok: true, value: null };
  return isDay(text) ? { ok: true, value: text } : { ok: false, problem: `Enter a date between ${PROJECT_LIMITS.minYear} and ${PROJECT_LIMITS.maxYear}.` };
}
