/**
 * lib/renovationProjects/storage.ts
 *
 * One home's renovation projects, kept in this browser. Never the sample
 * property: every function takes the id of a home of the user's own.
 *
 * Stored data is external data: each field is checked on the way in, an
 * unusable one becomes "not entered", and a project without a usable id is
 * left out.
 */

import type { AssumptionStore } from "../assumptionStorage";
import { renovationProjectsKey } from "../personalSlots";
import { PROJECT_TYPES, type ProjectType } from "../premiumTypes";
import { isAmount, isDay } from "./input";
import { PROJECT_LIMITS, PROJECT_STATUS_KEYS, ROOM_KEYS, type LineItem, type ProjectOrigin, type ProjectStep, type ProjectStatus, type Quote, type RenovationProject, type RoomKey } from "./types";

/** Ids become part of a photo's key, so nothing that could reach another key is accepted. */
const ID_PATTERN = /^[A-Za-z0-9-]{1,60}$/;
const UNNAMED = "Untitled project";

type Raw = Record<string, unknown>;

const asRaw = (value: unknown): Raw | null => (typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Raw) : null);
const text = (value: unknown, max: number): string => (typeof value === "string" ? value.slice(0, max) : "");
const amount = (value: unknown): number | null => (isAmount(value) ? value : null);
const day = (value: unknown): string | null => (isDay(value) ? value : null);
const timestamp = (value: unknown): string => (typeof value === "string" && !Number.isNaN(Date.parse(value)) ? value : "");
const oneOf = <T extends string>(value: unknown, options: readonly T[], fallback: T): T => options.find((option) => option === value) ?? fallback;

/** Reads a list, leaving out entries with no usable id and repeats of one. */
function parseList<T extends { id: string }>(raw: unknown, max: number, parse: (entry: Raw, id: string) => T): T[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const parsed: T[] = [];
  raw.forEach((value) => {
    const entry = asRaw(value);
    if (entry === null || typeof entry.id !== "string" || !ID_PATTERN.test(entry.id) || seen.has(entry.id)) return;
    seen.add(entry.id);
    parsed.push(parse(entry, entry.id));
  });
  return parsed.slice(0, max);
}

const parseItem = (raw: Raw, id: string): LineItem => ({ id, label: text(raw.label, PROJECT_LIMITS.label), estimated: amount(raw.estimated), actual: amount(raw.actual) });

const parseQuote = (raw: Raw, id: string): Quote => ({
  id,
  contractor: text(raw.contractor, PROJECT_LIMITS.label),
  amount: amount(raw.amount),
  quotedOn: day(raw.quotedOn),
  validUntil: day(raw.validUntil),
  includes: text(raw.includes, PROJECT_LIMITS.scopeNote),
  excludes: text(raw.excludes, PROJECT_LIMITS.scopeNote),
});

const parseStep = (raw: Raw, id: string): ProjectStep => ({ id, label: text(raw.label, PROJECT_LIMITS.label), start: day(raw.start), end: day(raw.end), isDone: raw.isDone === true });

function parseOrigin(value: unknown): ProjectOrigin | null {
  const raw = asRaw(value);
  if (raw === null || typeof raw.text !== "string" || raw.text === "" || !isDay(raw.copiedOn)) return null;
  return { text: raw.text.slice(0, PROJECT_LIMITS.origin), copiedOn: raw.copiedOn };
}

const parseProject = (raw: Raw, id: string): RenovationProject => ({
  id,
  name: text(raw.name, PROJECT_LIMITS.name) || UNNAMED,
  room: oneOf<RoomKey>(raw.room, ROOM_KEYS, "other"),
  type: PROJECT_TYPES.find((type: ProjectType) => type === raw.type) ?? null,
  status: oneOf<ProjectStatus>(raw.status, PROJECT_STATUS_KEYS, "planning"),
  style: text(raw.style, PROJECT_LIMITS.shortNote),
  materials: text(raw.materials, PROJECT_LIMITS.shortNote),
  budget: amount(raw.budget),
  items: parseList(raw.items, PROJECT_LIMITS.items, parseItem),
  quotes: parseList(raw.quotes, PROJECT_LIMITS.quotes, parseQuote),
  steps: parseList(raw.steps, PROJECT_LIMITS.steps, parseStep),
  notes: text(raw.notes, PROJECT_LIMITS.notes),
  ownUplift: amount(raw.ownUplift),
  origin: parseOrigin(raw.origin),
  createdAt: timestamp(raw.createdAt),
  updatedAt: timestamp(raw.updatedAt),
});

export interface StoredProjects {
  projects: RenovationProject[];
  /** "blocked": the browser refused to be read. "damaged": something stored could not be used and is not shown. */
  problem: "blocked" | "damaged" | null;
}

/** Never throws. */
export function readProjects(store: Pick<AssumptionStore, "getItem">, propertyId: string): StoredProjects {
  let stored: string | null;
  try {
    stored = store.getItem(renovationProjectsKey(propertyId));
  } catch {
    return { projects: [], problem: "blocked" };
  }
  if (stored === null) return { projects: [], problem: null };
  try {
    const parsed: unknown = JSON.parse(stored);
    const projects = parseList(parsed, PROJECT_LIMITS.projects, parseProject);
    return { projects, problem: Array.isArray(parsed) && projects.length === parsed.length ? null : "damaged" };
  } catch {
    return { projects: [], problem: "damaged" };
  }
}

/** False when the browser refused; never throws. */
export function writeProjects(store: AssumptionStore, propertyId: string, projects: readonly RenovationProject[]): boolean {
  try {
    store.setItem(renovationProjectsKey(propertyId), JSON.stringify(projects.slice(0, PROJECT_LIMITS.projects)));
    return true;
  } catch {
    return false;
  }
}

/** The photo store id of one side of a project's before and after. Removed with the home, whose id it starts with. */
export const projectPhotoId = (propertyId: string, projectId: string, side: "before" | "after"): string => `${propertyId}:project:${projectId}:${side}`;
