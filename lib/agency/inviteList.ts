/**
 * lib/agency/inviteList.ts
 *
 * Many people invited at once, from a pasted list or a CSV file: which column
 * holds what, who will be invited, and why the others are left out. Nothing
 * is corrected by guess, and everybody on the list is accounted for.
 *
 * The list is read in the browser. Only what `toSend` answers leaves it.
 */

import { guessColumns } from "../csvImport";
import { tidy } from "../listings";
import { hasLetters, isEmail, isRemark, isWords, readCell, readRows, type InviteRow } from "./inviteText";

/** The most the server takes in one go. */
export const MAX_INVITES = 500;
const MAX_NAME = 120;
const MAX_TEAM = 80;
const MAX_EXAMPLE = 30;

export const INVITE_FIELDS = [
  { key: "email", label: "Email", isRequired: true },
  { key: "name", label: "Name, or first name", isRequired: false },
  { key: "lastName", label: "Last name", isRequired: false },
  { key: "team", label: "Team or office", isRequired: false },
] as const;
export type InviteField = (typeof INVITE_FIELDS)[number]["key"];
/** The column each field is read from; null when the list has none. */
export type InviteMapping = Record<InviteField, number | null>;

export interface InviteList {
  /** What to call the columns; null for loose addresses, which have none. */
  headers: string[] | null;
  rows: InviteRow[];
  mapping: InviteMapping;
  /** A column could be what is missing, or several hold addresses, so the owner can say what each one is. */
  isUnsure: boolean;
}

// ---------------------------------------------------------------------------
// The columns
// ---------------------------------------------------------------------------

/** Column names as spreadsheets, Google and Microsoft write them, the closest first. An office's email is nobody's own, so it comes last. */
const NAMES = {
  email: [
    /^e ?mail( address(es)?)?s?$/,
    /^(work|business|member|agent|realtor|employee|person|personal|contact|direct|primary|preferred|user)('?s)? e ?mail( address(es)?)?s?$/,
    /^(user principal name|user ?name)$/,
    /^(?!.*\b(office|company|brokerage|firm|agency|branch|team|group|main|general)\b).*\be ?mails?\b/,
    /\be ?mails?\b/,
  ],
  name: [/^(full |display |agent |agent'?s |member |employee |contact |realtor )?name$/, /^(agent|realtor|member|employee|person|contact)$/],
  firstName: [/^(first|given)( ?name)?$/, /^fname$/],
  lastName: [/^(last|family)( ?name)?$/, /^(surname|lname)$/],
  team: [/^(team|office|branch)( ?name)?$/, /^(team|office)( or)? (office|team)$/, /^(office )?location$/, /^(department|group)$/],
} as const;
const KEYS = Object.keys(NAMES) as (keyof typeof NAMES)[];
const OF_AN_OFFICE = /\b(office|company|brokerage|firm|agency|branch|team|group|main|general)\b/i;
/** "Email Address [Required]" and "Email *" are the same as "Email Address" and "Email", but "Email (Office)" is not. */
const plainHeading = (heading: string): string => heading.replace(/(\S)\s*[[(*:](.*)$/, (whole: string, last: string, rest: string) => (OF_AN_OFFICE.test(rest) ? whole : last));
const guess = (headers: readonly string[]) => guessColumns(headers.map(plainHeading), KEYS, NAMES);
const LOOSE = 3;
/** One line above a list of addresses is a column name only when it is exactly one. Otherwise it may be somebody. */
const isHeading = (cell: string, isAlone: boolean): boolean => {
  if (isRemark(cell)) return false;
  if (!isAlone) return Object.values(guess([cell])).some((at) => at !== null);
  return Object.values(guessColumns([plainHeading(cell)], KEYS, { ...NAMES, email: NAMES.email.slice(0, LOOSE) })).some((at) => at !== null);
};

/** Teams are the same whatever their case and the spaces around them. */
const key = (text: string): string => tidy(text, MAX_TEAM).toLowerCase();
const cellsOf = (rows: readonly InviteRow[], at: number): string[] => rows.map(({ cells }) => cells[at] ?? "").filter((cell) => cell !== "");
const countAddresses = (rows: readonly InviteRow[], at: number): number => cellsOf(rows, at).filter((cell) => cell.includes("@")).length;
const columnsOf = (rows: readonly InviteRow[]): number[] => Array.from({ length: rows.reduce((most, { cells }) => Math.max(most, cells.length), 0) }, (_, at) => at);

const hasSeveralAddressColumns = (rows: readonly InviteRow[]): boolean => columnsOf(rows).filter((at) => countAddresses(rows, at) > 0).length > 1;

function addressColumn(rows: readonly InviteRow[]): number | null {
  const best = columnsOf(rows).reduce<{ at: number | null; count: number }>((most, at) => { const count = countAddresses(rows, at); return count > most.count ? { at, count } : most; }, { at: null, count: 0 });
  return best.at;
}

function isWordsColumn(rows: readonly InviteRow[], at: number): boolean {
  const cells = cellsOf(rows, at);
  return cells.length > 0 && cells.every(isWords);
}

/** Without column names: the one column that holds nothing but names of teams the agency has. */
function teamColumn(rows: readonly InviteRow[], email: number | null, teams: ReadonlySet<string>): number | null {
  const found = columnsOf(rows).filter((at) => { const cells = cellsOf(rows, at); return at !== email && cells.length > 0 && cells.every((cell) => teams.has(key(cell))); });
  return found.length === 1 ? found[0] : null;
}

/** Without column names: the one column that is clearly people. An office comes back on several rows, and two such columns could be anything. */
function nameColumn(rows: readonly InviteRow[], taken: readonly (number | null)[]): number | null {
  const isMostlyDifferent = (at: number) => { const cells = cellsOf(rows, at); return new Set(cells.map((cell) => cell.toLowerCase())).size * 10 >= cells.length * 9; };
  const words = columnsOf(rows).filter((at) => !taken.includes(at) && isWordsColumn(rows, at));
  if (words.length === 1) return isMostlyDifferent(words[0]) ? words[0] : null;
  const people = words.filter((at) => isMostlyDifferent(at) && cellsOf(rows, at).every((cell) => cell.includes(" ")));
  return people.length === 1 ? people[0] : null;
}

function mapHeadings(headers: readonly string[], rows: readonly InviteRow[]): Pick<InviteList, "mapping" | "isUnsure"> {
  const found = guess(headers);
  const isKnown = found.email !== null && countAddresses(rows, found.email) > 0;
  const email = isKnown ? found.email : addressColumn(rows) ?? found.email;
  const free = (at: number | null) => (at === email ? null : at);
  const name = free(found.name);
  // A column of phone numbers can be called "Office" too.
  const team = found.team !== null && cellsOf(rows, found.team).every((cell) => /^[\d\s()+.-]{7,}$/.test(cell)) ? null : free(found.team);
  const mapping = { email, name: name ?? free(found.firstName), lastName: name === null ? free(found.lastName) : null, team };
  const known: readonly (number | null)[] = [email, team, ...KEYS.map((key) => found[key])];
  const hasMore = headers.some((_, at) => !known.includes(at) && isWordsColumn(rows, at));
  return { mapping, isUnsure: !isKnown || hasSeveralAddressColumns(rows) || (hasMore && (mapping.name === null || team === null)) };
}

/** Columns without names are told apart by what they hold: "Column 3: North". */
const describeColumn = (rows: readonly InviteRow[], at: number): string => {
  const [example] = cellsOf(rows, at);
  return `Column ${at + 1}${example === undefined ? "" : `: ${example.length > MAX_EXAMPLE ? `${example.slice(0, MAX_EXAMPLE)}…` : example}`}`;
};

function mapWithoutHeadings(rows: readonly InviteRow[], teams: ReadonlySet<string>): Pick<InviteList, "headers" | "mapping" | "isUnsure"> {
  const email = addressColumn(rows);
  const team = teamColumn(rows, email, teams);
  const name = nameColumn(rows, [email, team]);
  const isText = (at: number) => { const cells = cellsOf(rows, at); return cells.length > 0 && cells.filter(hasLetters).length * 2 >= cells.length; };
  const hasMore = columnsOf(rows).some((at) => ![email, team, name].includes(at) && isText(at));
  return { headers: columnsOf(rows).map((at) => describeColumn(rows, at)), mapping: { email, name, lastName: null, team }, isUnsure: hasMore || hasSeveralAddressColumns(rows) };
}

/** The list with its columns, or why nobody can be read from it. `teams` are those the agency has. */
export function readInviteList(text: string, teams: readonly { name: string }[]): InviteList | { error: string } {
  if (text.trim() === "") return { error: "Paste a list of email addresses first." };
  if (!text.includes("@")) return { error: "There are no email addresses in this list." };
  const known = new Set(teams.map(({ name }) => key(name)));
  const { kind, headers, rows } = readRows(text, isHeading, (cell) => known.has(key(cell)));
  if (kind === "loose") return { headers, rows, mapping: { email: 0, name: 1, lastName: null, team: null }, isUnsure: false };
  if (headers !== null) return { headers, rows, ...mapHeadings(headers, rows) };
  return { rows, ...mapWithoutHeadings(rows, known) };
}

// ---------------------------------------------------------------------------
// The people
// ---------------------------------------------------------------------------

export interface InvitePerson {
  /** Their address, which nobody else on the list has. */
  id: string;
  email: string;
  name: string | null;
  /** The team's name, as the agency writes it if it has that team. */
  team: string | null;
  isNewTeam: boolean;
}

export interface LeftOut {
  line: number;
  /** What the list has there. */
  text: string;
  reason: string;
}

export interface InviteCheck {
  people: InvitePerson[];
  leftOut: LeftOut[];
  /** Teams on the list that the agency does not have, once each. */
  newTeams: string[];
}

interface AgencyNow {
  team: readonly { email: string }[];
  teams: readonly { name: string }[];
  invitations: readonly { email: string }[];
}

/** Everybody on the list: invited, or left out and why. */
export function checkInvites({ rows, mapping }: Pick<InviteList, "rows" | "mapping">, now: AgencyNow): InviteCheck {
  const members = new Set(now.team.map(({ email }) => email.toLowerCase()));
  const invited = new Set(now.invitations.map(({ email }) => email.toLowerCase()));
  const teams = new Map(now.teams.map(({ name }) => [key(name), name]));
  const added = new Map<string, string>();
  const lineOf = new Map<string, number>();

  const whyNot = (address: string): string | null => {
    if (!address.includes("@")) return "There is no email address.";
    if (!isEmail(address)) return "This is not an email address.";
    if (members.has(address)) return "Works here already.";
    if (invited.has(address)) return "Invited already.";
    const earlier = lineOf.get(address);
    return earlier === undefined ? null : `Twice in the list, first on line ${earlier}.`;
  };
  const teamOf = (typed: string): Pick<InvitePerson, "team" | "isNewTeam"> => {
    const wanted = tidy(typed, MAX_TEAM);
    if (wanted === "") return { team: null, isNewTeam: false };
    const known = teams.get(key(wanted));
    if (known !== undefined) return { team: known, isNewTeam: false };
    if (!added.has(key(wanted))) added.set(key(wanted), wanted);
    return { team: added.get(key(wanted)) ?? wanted, isNewTeam: true };
  };

  const read = rows.map(({ line, cells }): { person: InvitePerson } | { out: LeftOut } => {
    const cell = (field: InviteField): string => { const at = mapping[field]; return at === null ? "" : cells[at] ?? ""; };
    const { address, name: besides } = readCell(cell("email"));
    const reason = whyNot(address);
    if (reason !== null) return { out: { line, reason, text: address.includes("@") ? address : tidy(cells.filter((text) => text !== "").join(", "), MAX_NAME) } };
    lineOf.set(address, line);
    const name = tidy(`${cell("name")} ${cell("lastName")}`, MAX_NAME) || tidy(besides, MAX_NAME);
    return { person: { id: address, email: address, name: name === "" ? null : name, ...teamOf(cell("team")) } };
  });
  return {
    people: read.flatMap((one) => ("person" in one ? [one.person] : [])),
    leftOut: read.flatMap((one) => ("out" in one ? [one.out] : [])),
    newTeams: Array.from(added.values()),
  };
}

export interface PersonToInvite {
  email: string;
  name: string | null;
  team: string | null;
}

/** What the server is told. Without `addTeams`, people of a team that does not exist yet are invited without one. */
export const toSend = (people: readonly InvitePerson[], addTeams: boolean): PersonToInvite[] =>
  people.map(({ email, name, team, isNewTeam }) => ({ email, name, team: isNewTeam && !addTeams ? null : team }));
