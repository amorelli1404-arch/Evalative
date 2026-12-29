/**
 * lib/agency/privacyPlan.ts
 *
 * Whose everything will be once agents see only their own clients and work:
 * the server's proposal, with what the owner chose on top of it. Counting,
 * finding and the homes that two people share are worked out from that, so
 * they are right again after every choice. The server decides in the end.
 */

import type { AgencyPerson, PlannedWork, PrivacyPlan, WorkItem } from "../api/agency";

export interface Choice extends WorkItem {
  /** Null: nobody, so only owners see it. */
  person_id: string | null;
}
/** What the owner changed or confirmed, by workId(). */
export type Choices = ReadonlyMap<string, Choice>;

export interface AssignedWork extends PlannedWork {
  id: string;
  isChosen: boolean;
  /** Proposed from a name typed on a listing, and not confirmed yet. */
  isNameOnly: boolean;
}

export interface WorkCount {
  clients: number;
  other: number;
}
export const NO_WORK: WorkCount = { clients: 0, other: 0 };

export interface SharedHome {
  id: string;
  /** Null when the server sent none. */
  address: string | null;
  /** The people whose work opens it, with the names of that work. */
  people: { personId: string; titles: string[] }[];
}

/** Everything, what needs a look, what nobody has, or one person's. */
export type WorkFilter = "all" | "check" | "nobody" | { personId: string };

export const workId = ({ kind, key }: WorkItem): string => `${kind} ${key}`;

const isStillHere = ({ person_id: personId }: Choice, people: ReadonlySet<string>): boolean => personId === null || people.has(personId);

/** Whose each piece of work is by now. `people` are those who work here: somebody who left has nothing. */
export function assignWork(work: readonly PlannedWork[], choices: Choices, people: ReadonlySet<string>): AssignedWork[] {
  return work.map((item) => {
    const id = workId(item);
    const said = choices.get(id);
    const choice = said !== undefined && isStillHere(said, people) ? said : undefined;
    const wanted = choice === undefined ? item.person_id : choice.person_id;
    const personId = wanted !== null && people.has(wanted) ? wanted : null;
    return { ...item, id, person_id: personId, isChosen: choice !== undefined, isNameOnly: choice === undefined && item.reason === "listing" && personId !== null };
  });
}

/** These pieces of work go to one person. Giving one to whoever has it already confirms it. */
export function choose(choices: Choices, items: readonly WorkItem[], personId: string | null): Choices {
  return new Map([...choices, ...items.map(({ kind, key }): [string, Choice] => [workId({ kind, key }), { kind, key, person_id: personId }])]);
}

/** Only what the owner said. A choice for somebody who has left since is the server's to propose again. */
export function choicesToSend(choices: Choices, people: ReadonlySet<string>): Choice[] {
  return [...choices.values()].filter((choice) => isStillHere(choice, people));
}

/** How much each person has. Null is what nobody has. */
export function countWork(work: readonly AssignedWork[]): ReadonlyMap<string | null, WorkCount> {
  const counts = new Map<string | null, WorkCount>();
  for (const { person_id: personId, kind } of work) {
    const { clients, other } = counts.get(personId) ?? NO_WORK;
    counts.set(personId, kind === "client" ? { clients: clients + 1, other } : { clients, other: other + 1 });
  }
  return counts;
}

export function findWork(work: readonly AssignedWork[], filter: WorkFilter, text: string): AssignedWork[] {
  const wanted = text.trim().toLowerCase();
  const isIn = (item: AssignedWork): boolean => {
    if (filter === "all") return true;
    if (filter === "check") return item.isNameOnly;
    return item.person_id === (filter === "nobody" ? null : filter.personId);
  };
  return work.filter((item) => isIn(item) && (wanted === "" || item.title.toLowerCase().includes(wanted)));
}

/** The homes that the work of two or more people names: all of them will see its figures and mortgage. */
export function sharedHomes(work: readonly AssignedWork[], addresses: PrivacyPlan["addresses"]): SharedHome[] {
  const openedBy = new Map<string, Map<string, string[]>>();
  for (const item of work) {
    if (item.person_id === null) continue;
    for (const home of new Set(item.homes)) {
      const people = openedBy.get(home) ?? new Map<string, string[]>();
      people.set(item.person_id, [...(people.get(item.person_id) ?? []), item.title]);
      openedBy.set(home, people);
    }
  }
  return [...openedBy]
    .filter(([, people]) => people.size > 1)
    .map(([id, people]) => ({ id, address: addresses[id] ?? null, people: [...people].map(([personId, titles]) => ({ personId, titles })) }));
}

type Colleague = Pick<AgencyPerson, "id" | "team_id" | "is_manager" | "is_you">;

/** Who is proposed for the work of somebody who goes: their team's manager, else the owner who removes them. */
export function whoTakesOver<Person extends Colleague>(team: readonly Person[], leaver: Colleague): Person | undefined {
  const others = team.filter((person) => person.id !== leaver.id);
  const manager = leaver.team_id ? others.find((person) => person.is_manager && person.team_id === leaver.team_id) : undefined;
  return manager ?? others.find((person) => person.is_you);
}
