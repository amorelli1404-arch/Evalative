/**
 * lib/agency/workScope.ts
 *
 * What an agency that keeps work apart shows to whom, in words and lists: an
 * agent their own clients and work, a manager their team's too, an owner
 * everybody's. Null stands for every other case, where the pages stay as they
 * are. The server decides who may see and do what (core/agency_access.py);
 * nothing here opens anything.
 *
 * Whoever sees other people's work can also choose whose of it the lists show.
 */

import type { AgencyPerson, AgencyState } from "../api/agency";
import type { Client } from "../clients";
import { isLocalId } from "../localPortfolio";
import { nameToPick, personOptions, sharedNames, type PersonOption } from "./teamNames";

export type WorkScope = "own" | "team" | "all";

const you = (team: readonly AgencyPerson[]): AgencyPerson | null => team.find((person) => person.is_you) ?? null;

export function scopeOf(state: Pick<AgencyState, "agency" | "role" | "team" | "is_private"> | null): WorkScope | null {
  if (!state?.agency || !state.is_private) return null;
  if (state.role === "owner") return "all";
  return you(state.team)?.is_manager ? "team" : "own";
}

/** Above a list: whose work is in it. */
export const WHOSE_WORK: Record<WorkScope, string> = { own: "Your clients", team: "Your team", all: "Whole agency" };

/** Whether a list is "yours": it is not for whoever also sees other people's. Without a scope the words stay as they are. */
export const isYours = (scope: WorkScope | null): boolean => scope === null || scope === "own";

/** After "... are kept with your agency.": who sees them. */
export const WHO_SEES: Record<WorkScope, string> = {
  own: "Your colleagues do not see yours. The owners do, and so does the manager of your team if you have one.",
  team: "You see your own and your team's. The owners see everybody's.",
  all: "You see everybody's. An agent sees only their own, and a manager also their team's.",
};

/** After "Your download is ready.": what is in the file. */
export const FILE_HOLDS: Record<WorkScope, string> = {
  own: "It holds what you can see, not your colleagues' work.",
  team: "It holds what you can see: your own work and your team's.",
  all: "It holds the work of the whole agency.",
};

/** What is not on the list can be with a colleague, unless the reader sees everything. Then it is really gone. */
export const canBeWithColleague = (scope: WorkScope | null): boolean => scope === "own" || scope === "team";
/** In place of a client who is not on the list: true for one a colleague has, and for one who was removed. */
export const missingClient = (scope: WorkScope | null): string => (canBeWithColleague(scope) ? "Not in your list" : "No longer in your list");
/** The same as a choice in a form, which keeps it chosen until another is picked. */
export const missingClientChoice = (scope: WorkScope | null): string => (canBeWithColleague(scope) ? "Client not in your list" : "Client no longer in your list");
/** Whom to ask about work that is out of sight. A manager has no manager above them. */
export const askWhom = (scope: WorkScope | null): string => (scope === "team" ? "Ask an owner." : "Ask your manager or an owner.");

/** Who works in the team of the person signed in, themselves included. Nobody else without a team. */
export function myTeam(team: readonly AgencyPerson[]): AgencyPerson[] {
  const me = you(team);
  return team.filter((person) => person.is_you || (me?.team_id != null && person.team_id === me.team_id));
}

/** Whether they may give away what `current` looks after. An owner anything, others their own, a manager their team's. */
export function canGiveAway(scope: WorkScope | null, isOwner: boolean, team: readonly AgencyPerson[], current: AgencyPerson | null): boolean {
  if (isOwner || current?.is_you) return true;
  return scope === "team" && current !== null && myTeam(team).some(({ id }) => id === current.id);
}

/** Who it can go to: one's own work to anybody, the team's to somebody in the team. */
export function peopleToGiveTo(scope: WorkScope | null, team: readonly AgencyPerson[], current: AgencyPerson | null): AgencyPerson[] {
  const candidates = scope === "team" && !current?.is_you ? myTeam(team) : team;
  return candidates.filter(({ id }) => id !== current?.id);
}

type People = Pick<AgencyState, "agency" | "role" | "team" | "teams" | "is_private">;

export const EVERYONE = "";
export const NOBODY = "nobody";
const FEWEST_PEOPLE = 2;
const ofTeam = (id: string): string => `team:${id}`;
const ofPerson = (id: string): string => `person:${id}`;

/** Whose work the lists can show. Nothing to choose for an agent who sees only their own, and where nobody else works. */
export function peopleChoices(state: People | null): PersonOption[] {
  const scope = scopeOf(state);
  const people = !state?.agency || scope === "own" ? [] : scope === "team" ? myTeam(state.team) : state.team;
  if (state === null || people.length < FEWEST_PEOPLE) return [];
  const shared = sharedNames(state.team);
  const colleagues = personOptions(people.filter((person) => !person.is_you), scope === "team" ? [] : state.teams, (person) => nameToPick(person, shared));
  const mine = people.filter((person) => person.is_you).map(({ id }) => ({ value: ofPerson(id), label: "Me" }));
  const listed = colleagues.map(({ value, label, group = "People" }) => ({ value: ofPerson(value), label, group }));
  if (scope === "team") return [{ value: EVERYONE, label: WHOSE_WORK.team }, ...mine, ...listed];
  return [{ value: EVERYONE, label: "Everyone" }, ...mine, { value: NOBODY, label: "Nobody" }, ...state.teams.map(({ id, name }) => ({ value: ofTeam(id), label: name, group: "Teams" })), ...listed];
}

/** The choice as it stands today: everyone once the team or person is gone, or out of reach. */
export const currentChoice = (state: People | null, choice: string): string => (peopleChoices(state).some(({ value }) => value === choice) ? choice : EVERYONE);

/** Work with no person, or with somebody who no longer works here. Not what was added a moment ago: nobody has said yet whose that is. */
export function isNobodys(team: readonly AgencyPerson[]): (personId: string | null | undefined) => boolean {
  const known = new Set(team.map(({ id }) => id));
  return (personId) => personId === null || (personId !== undefined && !known.has(personId));
}

/** Whether work of this person belongs to the choice. Undefined is work that is not saved yet, which is one's own. */
export function isChosen(state: People | null, asked: string): (personId: string | null | undefined) => boolean {
  const choice = currentChoice(state, asked);
  if (state === null || choice === EVERYONE) return () => true;
  if (choice === NOBODY) return isNobodys(state.team);
  const chosen = new Set(state.team.filter(({ id, team_id }) => choice === ofPerson(id) || (team_id != null && choice === ofTeam(team_id))).map(({ id }) => id));
  const myId = you(state.team)?.id;
  return (personId) => { const id = personId === undefined ? myId : personId; return id != null && chosen.has(id); };
}

export interface ChoiceWords {
  /** Above a list or beside its title. */
  name: string;
  /** In place of a list the choice leaves empty. */
  nothing: string;
  /** It is the reader's own work. */
  isMine: boolean;
}

/** What to call the choice. Null while it is everyone. */
export function choiceWords(state: People | null, asked: string): ChoiceWords | null {
  const choice = currentChoice(state, asked);
  if (state === null || choice === EVERYONE) return null;
  if (choice === NOBODY) return { name: "Nobody looks after these", nothing: "Nothing here that needs a person.", isMine: false };
  if (choice === ofPerson(you(state.team)?.id ?? "")) return { name: "Your own work", nothing: "Nothing here for you.", isMine: true };
  const label = peopleChoices(state).find(({ value }) => value === choice)?.label ?? "";
  return { name: label, nothing: `Nothing here for ${label}.`, isMine: false };
}

/** "12 clients, listings and tasks have nobody looking after them", naming only what there is. Null when there is nothing. */
export function nobodyText(counts: readonly { one: string; many: string; count: number }[]): string | null {
  const some = counts.filter(({ count }) => count > 0);
  const total = some.reduce((sum, { count }) => sum + count, 0);
  if (total === 0) return null;
  if (total === 1) return `1 ${some[0].one} has nobody looking after ${some[0].one === "client" ? "them" : "it"}`;
  const names = some.map(({ many }) => many);
  return `${total.toLocaleString("en-US")} ${names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`} have nobody looking after them`;
}

/** The looked-up homes that the work on screen names and that are not on the list. Typed-in ones come with the records. */
export function homesNotListed(named: readonly (string | null)[], listed: readonly string[]): string[] {
  const here = new Set(listed);
  return Array.from(new Set(named.flatMap((id) => (id === null || id === "" || isLocalId(id) || here.has(id) ? [] : [id]))));
}

/** Clients who share a name, each with their agent beside it: the property list is filtered by that name. */
export function withAgentWhereShared(clients: readonly Client[], agentOf: (client: Client) => string | null): Client[] {
  const counts = new Map<string, number>();
  clients.forEach(({ name }) => counts.set(name.toLowerCase(), (counts.get(name.toLowerCase()) ?? 0) + 1));
  return clients.map((client) => {
    const agent = (counts.get(client.name.toLowerCase()) ?? 0) > 1 ? agentOf(client) : null;
    return agent === null ? client : { ...client, name: `${client.name} (${agent})` };
  });
}
