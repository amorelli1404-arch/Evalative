/**
 * lib/agency/teamNames.ts
 *
 * What to call the people of an agency where they are picked by name. Leads,
 * listings and closed deals find their agent by name, so two people who share
 * one are told apart on screen, and the owner hears of it.
 */

interface Named {
  name: string | null;
  email: string;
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
