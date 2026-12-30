/**
 * lib/readParts.ts
 *
 * The small checks every stored record is read with. Stored data is external
 * data: a value that is not what it should be reads as missing.
 */

import { remember } from "./remember";

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MAX_PRICE = 1_000_000_000;

export const tidy = (text: string, max: number): string => text.replace(/\s+/g, " ").trim().slice(0, max);
const isRealDay = remember((day: string): boolean => { const at = new Date(`${day}T00:00:00Z`); return !Number.isNaN(at.getTime()) && at.toISOString().startsWith(day); });
/** A day that exists, as YYYY-MM-DD: February 30 is not one. */
export const isDay = (value: unknown): value is string => typeof value === "string" && DAY.test(value) && isRealDay(value);
export const amount = (value: unknown, max: number, min = 0): number | null => (typeof value === "number" && Number.isFinite(value) && value >= min && value <= max ? value : null);
export const price = (value: unknown): number | null => amount(value, MAX_PRICE, 1);
export const asText = (value: unknown): string => (typeof value === "string" ? value : "");
export const asRecord = (value: unknown): Record<string, unknown> => (typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : {});
/** The entry of a fixed list this is; null when it is none of them. */
export const oneOf = <T extends string>(options: readonly T[], value: unknown): T | null => options.find((option) => option === value) ?? null;
export const isMoment = (value: unknown): value is string => typeof value === "string" && !Number.isNaN(Date.parse(value));

/** A stored list, item by item: what cannot be read, and a second item with the same id, is left out. */
export function readList<T extends { id: string }>(raw: unknown, read: (item: unknown) => T | null, max: number): T[] {
  if (!Array.isArray(raw)) return [];
  const items = new Map<string, T>();
  raw.forEach((entry) => { const item = read(entry); if (item !== null && !items.has(item.id)) items.set(item.id, item); });
  return Array.from(items.values()).slice(-max);
}
