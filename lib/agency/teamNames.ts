/**
 * lib/agency/teamNames.ts
 *
 * What to call the people of an agency where they are picked by name. Leads,
 * listings and closed deals find their agent by name, so two people who share
 * one are told apart on screen, and the owner hears of it. In a big agency
 * they are picked from under their team, and long lists of them are searched.
 */

interface Named {
  name: string | null;
  email: string;
}

interface Member {
  id: string;
  team_id?: string | null;
  is_you?: boolean;
}

interface Team {
  id: string;
  name: string;
}

const plain = (name: string): string => name.trim().toLowerCase();

/** Every name that more than one person has, once each, as the first of them writes it. */
export function sharedNames(team: readonly Named[]): string[] {
  const names = team.flatMap(({ name }) => (name === null || name.trim() === "" ? [] : [name.trim()]));
  const isFirst = (name: string, index: number) => names.findIndex((other) => plain(other) === plain(name)) === index;
  return names.filter((name, index) => isFirst(name, index) && names.filter((other) => plain(other) === plain(name)).length > 1);
}

/** Their name, with the email address where somebody else has the same one. */
export function nameToPick(person: Named, shared: readonly string[]): string {
  if (person.name === null || person.name.trim() === "") return person.email;
  return shared.some((name) => plain(name) === plain(person.name ?? "")) ? `${person.name} (${person.email})` : person.name;
}

export interface PersonOption {
  value: string;
  label: string;
  /** The team they are listed under. */
  group?: string;
}

const NO_TEAM_LABEL = "No team";
const inOrder = (a: PersonOption, b: PersonOption): number => a.label.localeCompare(b.label, "en-US", { sensitivity: "base" });

/**
 * People for a choice, by name: oneself first, then each team with its people,
 * then those in no team. One plain list where that would say nothing.
 */
export function personOptions<P extends Member>(people: readonly P[], teams: readonly Team[], labelOf: (person: P) => string): PersonOption[] {
  const optionsOf = (some: readonly P[]): PersonOption[] => some.map((person) => ({ value: person.id, label: labelOf(person) })).sort(inOrder);
  const me = people.filter((person) => person.is_you);
  const others = people.filter((person) => !person.is_you);
  const teamIds = new Set(teams.map(({ id }) => id));
  const groups = [
    ...teams.map(({ id, name }) => ({ name, people: others.filter((person) => person.team_id === id) })),
    { name: NO_TEAM_LABEL, people: others.filter((person) => person.team_id == null || !teamIds.has(person.team_id)) },
  ].filter((group) => group.people.length > 0);
  const listed = groups.length < 2 ? optionsOf(others) : groups.flatMap((group) => optionsOf(group.people).map((option) => ({ ...option, group: group.name })));
  return [...optionsOf(me), ...listed];
}

/** In place of a team's id: the people who are in none. */
export const NO_TEAM = "none";

/** Everybody whose name or email address has each word of `text`, in one team unless `teamId` is empty. The order stays. */
export function findPeople<P extends Named & Pick<Member, "team_id">>(people: readonly P[], text: string, teamId: string): P[] {
  const words = plain(text).split(/\s+/).filter((word) => word !== "");
  return people.filter((person) => {
    const isInTeam = teamId === "" || (teamId === NO_TEAM ? person.team_id == null : person.team_id === teamId);
    const about = `${person.name ?? ""} ${person.email}`.toLowerCase();
    return isInTeam && words.every((word) => about.includes(word));
  });
}
