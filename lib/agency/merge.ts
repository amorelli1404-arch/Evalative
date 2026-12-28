/**
 * lib/agency/merge.ts
 *
 * Two people changed the same record at the same time. What only one of them
 * touched is kept from both; where they changed the same thing, the change
 * made here wins and `isClash` says so, so the person can be told. Two
 * texts, and two saved reports, are both kept.
 */

import { addressKey } from "../valuations";

export type RecordData = Record<string, unknown>;

export interface Merged {
  data: RecordData;
  /** The same thing was changed on both sides, so the person should look at it. */
  isClash: boolean;
}

/** How a record's one long text is put together: as fields, as prose, or as numbered versions. */
export type MergeRule = "fields" | "prose" | "versions";

/** When a record was last saved: every save changes it, which is no disagreement. */
const TIME_FIELDS: readonly string[] = ["savedAt", "updatedAt"];

const isObject = (value: unknown): value is RecordData => typeof value === "object" && value !== null && !Array.isArray(value);

/** The value as text with its fields in a fixed order, so equal records have equal text. */
export function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (!isObject(value)) return JSON.stringify(value) ?? "null";
  const fields = Object.keys(value).filter((key) => value[key] !== undefined).sort();
  return `{${fields.map((key) => `${JSON.stringify(key)}:${canonical(value[key])}`).join(",")}}`;
}

/** Lists of things with an id (or a version number) can be combined one thing at a time. */
function byId(list: readonly unknown[]): RecordData | null {
  const pairs = list.map((item) => (isObject(item) ? [String(item.id ?? item.version ?? ""), item] as const : ["", item] as const));
  const ids = new Set(pairs.map(([id]) => id));
  return ids.has("") || ids.size !== pairs.length ? null : Object.fromEntries(pairs);
}

/** Both texts, one below the other. What they started from is not repeated. */
function mergeProse(base: string, mine: string, theirs: string): { text: string; isClash: boolean } {
  if (mine.includes(theirs)) return { text: mine, isClash: false };
  if (theirs.includes(mine)) return { text: theirs, isClash: false };
  const added = base !== "" && mine.startsWith(base) && theirs.startsWith(base) ? theirs.slice(base.length) : theirs;
  return { text: `${mine.trimEnd()}\n\n${added.trim()}`, isClash: true };
}

/** Two people both saved "version 4": the one saved here takes the next free number. */
function renumber(base: readonly unknown[], mine: readonly unknown[], theirs: readonly unknown[]): { items: unknown[]; isClash: boolean } {
  const versionOf = (item: unknown): number => (isObject(item) && typeof item.version === "number" ? item.version : 0);
  const numbers = (list: readonly unknown[]) => new Map(list.map((item) => [versionOf(item), canonical(item)]));
  const [known, other] = [numbers(base), numbers(theirs)];
  const isTaken = (item: unknown): boolean => !known.has(versionOf(item)) && other.has(versionOf(item)) && other.get(versionOf(item)) !== canonical(item);
  const highest = Math.max(0, ...mine.map(versionOf), ...theirs.map(versionOf));
  const moved = mine.filter(isTaken).sort((a, b) => versionOf(a) - versionOf(b));
  const items = mine.map((item) => (moved.includes(item) ? { ...(item as RecordData), version: highest + 1 + moved.indexOf(item) } : item));
  return { items, isClash: moved.length > 0 };
}

/** Two lists of things with an id, put together one thing at a time. Null when a list holds anything else. */
function mergeItems(base: readonly unknown[], mine: readonly unknown[], theirs: readonly unknown[]): { items: unknown[]; isClash: boolean } | null {
  const [baseItems, myItems, theirItems] = [byId(base), byId(mine), byId(theirs)];
  if (baseItems === null || myItems === null || theirItems === null) return null;
  const merged = mergeRecords(baseItems, myItems, theirItems);
  return { items: Object.values(merged.data), isClash: merged.isClash };
}

const idOf = (item: unknown): unknown => (isObject(item) ? item.id : undefined);
const withoutId = (item: unknown): string => canonical({ ...(item as RecordData), id: undefined });
const homeOf = (item: unknown): string | null => (isObject(item) && typeof item.address === "string" && item.address.trim() !== "" ? addressKey(item.address) : null);

/**
 * A list inside a record, such as a valuation's comparables. The same thing
 * added by both is kept once. The person is told when both added the same home
 * with other figures, or when one side let go of everything that was there:
 * the record may be about another home now.
 */
function mergeList(base: readonly unknown[], mine: readonly unknown[], theirs: readonly unknown[]): { items: unknown[]; isClash: boolean } | null {
  const known = new Set(base.map(idOf));
  const isAdded = (item: unknown): boolean => !known.has(idOf(item));
  const theirNew = theirs.filter(isAdded);
  const sameAsTheirs = new Set(theirNew.map(withoutId));
  const own = mine.filter((item) => !isAdded(item) || !sameAsTheirs.has(withoutId(item)));
  const theirHomes = new Set(theirNew.map(homeOf));
  const isEmptied = (side: readonly unknown[]): boolean => base.length > 0 && !side.some((item) => known.has(idOf(item)));
  const merged = mergeItems(base, own, theirs);
  return merged && { ...merged, isClash: merged.isClash || isEmptied(mine) || isEmptied(theirs) || own.some((item) => isAdded(item) && homeOf(item) !== null && theirHomes.has(homeOf(item))) };
}

/** The same for a field that is not there while the list is empty. Null when any of them is no list. */
function mergeLists(...sides: [base: unknown, mine: unknown, theirs: unknown]): ReturnType<typeof mergeList> {
  if (!sides.some(Array.isArray)) return null;
  const [base, mine, theirs] = sides.map((side): unknown => (side === undefined ? [] : side));
  return Array.isArray(base) && Array.isArray(mine) && Array.isArray(theirs) ? mergeList(base, mine, theirs) : null;
}

/** Some records are one text holding JSON. Null when the texts cannot be combined. */
function mergeText(base: unknown, mine: unknown, theirs: unknown, rule: MergeRule): { text: string; isClash: boolean } | null {
  if (typeof mine !== "string" || typeof theirs !== "string") return null;
  if (rule === "prose") return mergeProse(typeof base === "string" ? base : "", mine, theirs);
  try {
    const [b, m, t]: unknown[] = [JSON.parse(typeof base === "string" ? base : "null"), JSON.parse(mine), JSON.parse(theirs)];
    if (isObject(m) && isObject(t)) {
      const merged = mergeRecords(isObject(b) ? b : {}, m, t);
      return { text: JSON.stringify(merged.data), isClash: merged.isClash };
    }
    if (!Array.isArray(m) || !Array.isArray(t)) return null;
    const baseList: readonly unknown[] = Array.isArray(b) ? b : [];
    const own = rule === "versions" ? renumber(baseList, m, t) : { items: m, isClash: false };
    const merged = mergeItems(baseList, own.items, t);
    return merged && { text: JSON.stringify(merged.items), isClash: merged.isClash || own.isClash };
  } catch {
    return null;
  }
}

/** `base` is the record both changes started from. */
export function mergeRecords(base: RecordData, mine: RecordData, theirs: RecordData, rule: MergeRule = "fields"): Merged {
  let isClash = false;
  const keys = Array.from(new Set([...Object.keys(theirs), ...Object.keys(mine)]));
  const kept = keys.flatMap((key): [string, unknown][] => {
    const [b, m, t] = [base[key], mine[key], theirs[key]];
    const [baseText, myText, theirText] = [canonical(b), canonical(m), canonical(t)];
    const pick = (value: unknown): [string, unknown][] => (value === undefined ? [] : [[key, value]]);
    if (myText === baseText) return pick(t);
    if (theirText === baseText || theirText === myText) return pick(m);
    if (TIME_FIELDS.includes(key)) return pick(String(m) > String(t) ? m : t);
    const text = key === "text" ? mergeText(b, m, t, rule) : null;
    const list = mergeLists(b, m, t);
    isClash = isClash || ((text ?? list)?.isClash ?? true);
    // Emptied by both, for a list that is not kept once it is empty.
    if (list?.items.length === 0 && (m === undefined || t === undefined)) return [];
    return pick(text?.text ?? list?.items ?? m);
  });
  return { data: Object.fromEntries(kept), isClash };
}
