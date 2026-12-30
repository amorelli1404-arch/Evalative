/**
 * lib/opportunityDecisions.ts
 *
 * What the agency decided about an opportunity (whose it is, whether it is
 * saved, dismissed or done), and the areas whose market changes it watches. The
 * opportunities themselves are never stored: they are worked out from the
 * records each time (lib/agencyOpportunities.ts).
 *
 * A dismissal, like marking it done, remembers the evidence it was made on. Once that is different,
 * it no longer counts and the opportunity is shown again.
 */

import { MAX_KEPT } from "./keptLimit";
import { asRecord, asText, isDay, tidy } from "./listings";
import { MAX_AREA_LENGTH, areaKey, areaName } from "./marketRecords";

export const DECISIONS_NAME = "evalative.opportunities.v1";
export const WATCHED_AREAS_NAME = "evalative.areas.v1";

const MAX_ID_LENGTH = 200;
const MAX_NAME_LENGTH = 120;
const MAX_TITLE_LENGTH = 200;
const MAX_KEY_LENGTH = 20_000;

export interface Assignee {
  /** Of the agency's team; null for a name that is only on the listings. */
  id: string | null;
  name: string;
}

export interface OpportunityDecision {
  /** The opportunity's own. */
  id: string;
  /** What it was about, for the export. It names no client or property of the agency: those are looked up, and gone once they are deleted. */
  title: string;
  assignee: Assignee | null;
  isSaved: boolean;
  /** The evidence it was dismissed on; null when it was not. */
  dismissedKey: string | null;
  /** The evidence it was marked as done on, and the day; left out when it was not. */
  doneKey?: string | null;
  doneOn?: string | null;
  /** YYYY-MM-DD */
  changedOn: string;
}

/** Somebody on the team. */
export interface TeamMember {
  id: string;
  /** What colleagues see: the name, or without one the email address. */
  name: string;
}

const isSameName = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase();

/** The one person on the team with this name; null when nobody has it, or more than one. */
export function memberNamed(team: readonly TeamMember[], name: string): TeamMember | null {
  const matches = team.filter((person) => isSameName(person.name, name));
  return matches.length === 1 ? matches[0] : null;
}

/** Who it was given to, as they are on the team today. A name from the listings, given before they joined, is theirs too. Somebody who left keeps their name on it. */
export function onTeam(assignee: Assignee | null, team: readonly TeamMember[]): Assignee | null {
  if (assignee === null) return null;
  const person = assignee.id === null ? memberNamed(team, assignee.name) : team.find(({ id }) => id === assignee.id) ?? null;
  return person === null ? assignee : { id: person.id, name: person.name };
}

/** `myId` is null outside an agency, where nothing is anybody's in particular. */
export const isGivenTo = (assignee: Assignee | null, myId: string | null): boolean => myId !== null && assignee !== null && assignee.id === myId;

/** What is theirs first, then what nobody has, then what colleagues have. The order within each stays. */
export function theirsFirst<T extends { assignee: Assignee | null }>(items: readonly T[], myId: string | null): T[] {
  const isTheirs = ({ assignee }: T) => isGivenTo(assignee, myId);
  return [...items.filter(isTheirs), ...items.filter(({ assignee }) => assignee === null), ...items.filter((item) => item.assignee !== null && !isTheirs(item))];
}

export type DecisionChange = Partial<Pick<OpportunityDecision, "assignee" | "isSaved" | "dismissedKey" | "doneKey">>;

/** The list with one opportunity decided. One with nothing left to remember stays, so that what a colleague decides at the same moment is not lost with it. */
export function decide(list: readonly OpportunityDecision[], about: { id: string; title: string }, change: DecisionChange, today: string): OpportunityDecision[] {
  const before = list.find(({ id }) => id === about.id) ?? { assignee: null, isSaved: false, dismissedKey: null };
  const next: OpportunityDecision = { ...before, ...change, ...(change.doneKey !== undefined && { doneOn: change.doneKey === null ? null : today }), id: about.id, title: about.title, changedOn: today };
  return [...list.filter(({ id }) => id !== about.id), next];
}

/** Whether anything is decided about it still. */
export const isDecided = ({ assignee, isSaved, dismissedKey, doneKey = null }: OpportunityDecision): boolean => assignee !== null || isSaved || dismissedKey !== null || doneKey !== null;

/** An area is kept by its name in small letters, so it is watched once however it is written. */
export interface WatchedArea {
  id: string;
  area: string;
}

export const isWatched = (list: readonly WatchedArea[], area: string): boolean => list.some(({ id }) => id === areaKey(area));
export const toggleWatched = (list: readonly WatchedArea[], area: string): WatchedArea[] =>
  isWatched(list, area) ? list.filter(({ id }) => id !== areaKey(area)) : [...list, { id: areaKey(area), area }];

// ---------------------------------------------------------------------------
// Stored lists
// ---------------------------------------------------------------------------

function parseAssignee(raw: unknown): Assignee | null {
  const r = asRecord(raw);
  const name = tidy(asText(r.name), MAX_NAME_LENGTH);
  return name === "" ? null : { id: asText(r.id) || null, name };
}

function parseDecision(raw: unknown): OpportunityDecision | null {
  const r = asRecord(raw);
  const id = asText(r.id);
  if (id === "" || id.length > MAX_ID_LENGTH) return null;
  const dismissedKey = asText(r.dismissedKey).slice(0, MAX_KEY_LENGTH) || null;
  const doneKey = asText(r.doneKey).slice(0, MAX_KEY_LENGTH);
  return { id, title: tidy(asText(r.title), MAX_TITLE_LENGTH), assignee: parseAssignee(r.assignee), isSaved: r.isSaved === true, dismissedKey, ...(doneKey !== "" && { doneKey, doneOn: isDay(r.doneOn) ? r.doneOn : null }), changedOn: isDay(r.changedOn) ? r.changedOn : "" };
}

function parseArea(raw: unknown): WatchedArea | null {
  const area = areaName(asText(asRecord(raw).area)).slice(0, MAX_AREA_LENGTH);
  return area === "" ? null : { id: areaKey(area), area };
}

function parseList<T extends { id: string }>(raw: string | null, parse: (item: unknown) => T | null): T[] {
  try {
    const stored: unknown = JSON.parse(raw ?? "null");
    if (!Array.isArray(stored)) return [];
    const seen = new Set<string>();
    return stored.map(parse).filter((item): item is T => item !== null && !seen.has(item.id) && Boolean(seen.add(item.id))).slice(0, MAX_KEPT);
  } catch {
    return [];
  }
}

export const parseDecisions = (raw: string | null): OpportunityDecision[] => parseList(raw, parseDecision);
export const parseWatchedAreas = (raw: string | null): WatchedArea[] => parseList(raw, parseArea);
