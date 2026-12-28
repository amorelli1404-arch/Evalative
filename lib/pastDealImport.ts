/**
 * lib/pastDealImport.ts
 *
 * Past deals from a CSV file: who bought which home, when it closed and with
 * which agent. Every row is checked before anything is added. The home goes
 * to the client it was bought by, a client who is not there yet is added, and
 * nothing that is there already is changed.
 *
 * Only purchases count: a client who sold a home no longer owns it.
 */

import { splitAddress } from "./addressLine";
import { EARLIEST_CLOSING, EMPTY_CLIENT, MAX_CLIENT_NAME_LENGTH, MAX_CONTACT_LENGTH, addClient, clientErrors, withDeals, type Client } from "./clients";
import { guessColumns, headerKey, readDay, type CheckedRow, type CsvTable, type RowStatus } from "./csvImport";
import { tidy } from "./listings";
import { MAX_DEALS, homeOfDeal, type PastDeal } from "./pastDeals";
import { isSameHome } from "./sameHome";
import { isStateCode } from "./kitchenRenovation/stateLabor";
import { MAX_ADDRESS_LENGTH, MAX_AGENT_LENGTH, MAX_LOCALITY_LENGTH } from "./valuations";

export const DEAL_FIELDS = [
  { key: "client", label: "Client", isRequired: true },
  { key: "lastName", label: "Client's last name, if in its own column", isRequired: false },
  { key: "address", label: "Address of the home they bought", isRequired: true },
  { key: "closedOn", label: "Closing date", isRequired: true },
  { key: "city", label: "Town, if not in the address", isRequired: false },
  { key: "state", label: "State, if not in the address", isRequired: false },
  { key: "zip", label: "ZIP code, if not in the address", isRequired: false },
  { key: "agent", label: "Agent", isRequired: false },
  { key: "email", label: "Client's email", isRequired: false },
  { key: "phone", label: "Client's phone", isRequired: false },
  { key: "side", label: "Side: buyer or seller", isRequired: false },
] as const;
export type DealField = (typeof DEAL_FIELDS)[number]["key"];
export type DealMapping = Record<DealField, number | null>;

const FIRST_NAME = /^(client |buyer |contact )?first ?name$/;
/** The agent's own email under every client would make one client of them all. */
const NOT_SOMEBODY_ELSES = "^(?!.*\\b(agent|broker(age)?|realtor|office|lender|loan|mortgage|escrow|title|seller|listing|co ?op|attorney)\\b)";

const NAMES: Partial<Record<DealField, readonly RegExp[]>> = {
  client: [
    // Only what names a person: "Buyer Financing" and "Buyer Brokerage" start the same.
    /^(client|buyer|purchaser|customer|contact)('?s'?|\(s\))?( ?1)?( full| legal)?( ?names?(\(s\))?)?( ?1)?$/, /^(full )?name$/, FIRST_NAME,
  ],
  lastName: [/^(client |buyer |contact )?(last ?name|surname)$/],
  // The home they bought comes before an address that can be where they live now.
  address: [
    /^(property|purchased?|subject)( street| full)? address$/, /^property$/, /^(full |street )?address$/, /^home( address)?$/,
    /^(?!.*\b(e ?mail|mailing|current|client|buyer|contact|agent|broker(age)?|office|ip)\b).*address/,
  ],
  closedOn: [/^(closing|closed|close|sold|sale|purchase|settlement) ?date$/, /^(date closed|closed on|date of closing|closed)$/],
  city: [/^(property )?(city|town)$/, /^city.*(state|zip)/],
  state: [/^(property )?state( or province)?$/],
  zip: [/^(property )?(zip|zip ?code|postal ?code)$/],
  agent: [
    /^buyer'?s? agent( full)?( ?name)?$/, /^(agent|selling agent|assigned to|realtor)( full)?( ?name)?$/,
    /^(?!.*\b(list|listing|seller|e ?mail|phone|mobile|cell|id|office|brokerage|license|commission|split)\b).*agent/,
  ],
  email: [/^(client |buyer |contact )?e ?mail( address)?$/, new RegExp(`${NOT_SOMEBODY_ELSES}.*e ?mail`)],
  phone: [/^(client |buyer |contact )?(phone|mobile|cell)( ?number)?$/, new RegExp(`${NOT_SOMEBODY_ELSES}.*(phone|mobile|cell)`)],
  side: [/^(side|representation|represented)$/],
};

const SIDE_WORDS = " (side|agent|rep|representation|representative)";
const BOUGHT = new RegExp(`^(b|(buy|buyers?|buying|purchase|purchasers?)(${SIDE_WORDS})?)$`);
/** "Selling agent" is left out: in an MLS it is the buyer's. */
const SOLD = new RegExp(`^(s|l|sale|selling|(sell|sellers?|list|listing)(${SIDE_WORDS})?)$`);
const sideKey = (text: string): string => text.toLowerCase().replace(/[\u2018\u2019\ufffd']/g, "").replace(/[\s_-]+/g, " ").trim();
/** Said in full. An "S" or "Sale" can be a status too. */
const isSideWord = (key: string): boolean => /^(buy|purchas|sell|list)/.test(key) && (BOUGHT.test(key) || SOLD.test(key));

/** The column that says who bought and who sold, by what is in it: it goes by many names, and without it a home a client sold counts as bought. */
function sideColumn(rows: readonly (readonly string[])[], width: number, used: readonly (number | null)[]): number | null {
  const at = Array.from({ length: width }, (_, index) => index).find((index) => {
    const said = rows.map((cells) => sideKey(cells[index] ?? "")).filter((key) => key !== "");
    return !used.includes(index) && said.length > 0 && said.filter(isSideWord).length * 2 >= said.length;
  });
  return at ?? null;
}

/** Which column is what, for the agent to check. */
export function guessDealMapping({ headers, rows }: Pick<CsvTable, "headers" | "rows">): DealMapping {
  const byName = guessByName(headers);
  return { ...byName, side: byName.side ?? sideColumn(rows.map(({ cells }) => cells), headers.length, Object.values(byName)) };
}

function guessByName(headers: readonly string[]): DealMapping {
  // Email first: "Email address" is no address of a home.
  const order: DealField[] = ["email", "client", "lastName", "address", "closedOn", "city", "state", "zip", "agent", "phone", "side"];
  const guessed = guessColumns(headers, order, NAMES);
  // A last name goes with a first name, and a first name alone names nobody.
  const isFirstName = guessed.client !== null && FIRST_NAME.test(headerKey(headers[guessed.client]));
  if (!isFirstName) return { ...guessed, lastName: null };
  return guessed.lastName === null ? { ...guessed, client: null } : guessed;
}

/** A row that can be added. */
export interface NewDeal {
  clientName: string;
  email: string;
  phone: string;
  /** The client it goes to; null for one who is not there yet. */
  client: Pick<Client, "id" | "name"> | null;
  deal: Omit<PastDeal, "id">;
}

export interface DealCheckOptions {
  mapping: DealMapping;
  clients: readonly Client[];
  today: string;
}

const sameText = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase();
/** Both are known, and they are not the same. */
const isOther = (a: string, b: string): boolean => a !== "" && b !== "" && !sameText(a, b);

/** The client a row is about: by name, else by email. */
function clientFor(clients: readonly Client[], name: string, email: string): Client | { error: string } | null {
  const byName = clients.find((client) => sameText(client.name, name));
  if (!byName) return (email !== "" && clients.find((client) => sameText(client.email, email))) || null;
  return isOther(byName.email, email) ? { error: `You have a client called ${byName.name} with another email address. Change one of the names first.` } : byName;
}

function sideError(side: string): string | null {
  const said = sideKey(side);
  if (said === "" || BOUGHT.test(said)) return null;
  if (SOLD.test(said)) return "They sold this home, so they no longer own it.";
  return `Side "${side}" does not say that they bought it.`;
}

/** Five digits, or empty. Spreadsheets drop the zeros at the front, the dash, or add ".0". */
function readZip(text: string): string {
  const digits = text.replace(/\.0+$/, "").replace(/[\s-]/g, "");
  if (/^\d{3,5}$/.test(digits)) return digits.padStart(5, "0");
  return /^\d{7,9}$/.test(digits) ? digits.padStart(9, "0").slice(0, 5) : "";
}

/** Two letters, or empty: "NJ", "N.J." or "New Jersey". */
const readState = (text: string): string => splitAddress(`1 Main St, Town, ${text.replace(/^([a-z])\W*([a-z])\W*$/i, "$1$2")}`).parts.state;

/** A town's column can hold its state and ZIP code too. "New York" and "Washington" alone are towns there. */
function readTown(text: string): { city: string; state: string; zip: string } {
  const isMore = /,|\d{5}/.test(text) || isStateCode(/\s([A-Z]{2})$/.exec(text)?.[1] ?? "");
  const parts = isMore ? splitAddress(`1 Main St, ${text}`).parts : null;
  return { city: parts?.city || text, state: parts?.state ?? "", zip: parts?.zip ?? "" };
}

/** The street, and the town, state and ZIP code from the address itself or from their own columns. */
function readHome(address: string, columns: { city: string; state: string; zip: string }): { title: string; locality: string; isPlaceKnown: boolean } {
  const town = readTown(columns.city);
  const typed = splitAddress(address).parts;
  // With the town in its own column, one at the end of the street line is only believed when that says more, or says the same.
  const isWhole = town.city === "" || typed.state !== "" || typed.zip !== "" || sameText(typed.city, town.city);
  const { street, ...own } = isWhole ? typed : { ...typed, street: address, city: "" };
  const [city, state, zip] = [own.city || town.city, own.state || readState(columns.state) || town.state, own.zip || readZip(columns.zip) || town.zip];
  return { title: street || address, locality: [city, [state, zip].filter(Boolean).join(" ")].filter(Boolean).join(", "), isPlaceKnown: city !== "" || zip !== "" };
}

interface DealReading {
  address: string;
  deal: NewDeal | null;
  notes: string[];
}

function readDeal(cells: readonly string[], { mapping, clients, today }: DealCheckOptions): DealReading {
  const cell = (field: DealField): string => { const at = mapping[field]; return at === null ? "" : (cells[at] ?? "").trim(); };
  const home = readHome(cell("address").replace(/\s+/g, " "), { city: cell("city"), state: cell("state"), zip: cell("zip") });
  const address = tidy(home.title, MAX_ADDRESS_LENGTH);
  const locality = tidy(home.locality, MAX_LOCALITY_LENGTH);
  const closedOn = readDay(cell("closedOn"));
  const read = { ...EMPTY_CLIENT, name: tidy(`${cell("client")} ${cell("lastName")}`, MAX_CLIENT_NAME_LENGTH), email: tidy(cell("email"), MAX_CONTACT_LENGTH), phone: tidy(cell("phone"), MAX_CONTACT_LENGTH) };
  const wrong = clientErrors([], read, null);
  const email = wrong.email === undefined ? read.email : "";
  const phone = wrong.phone === undefined ? read.phone : "";
  const known = clientFor(clients, read.name, email);
  const errors = [
    read.name === "" ? "No client." : null,
    address === "" ? "No address." : null,
    closedOn === null ? "No closing date." : closedOn === undefined ? `Closing date "${cell("closedOn")}" cannot be read.` : closedOn > today ? "The closing date is in the future." : closedOn < EARLIEST_CLOSING ? "The closing date is too long ago." : null,
    sideError(cell("side")),
    known !== null && "error" in known ? known.error : null,
  ].filter((text): text is string => text !== null);
  if (errors.length > 0 || !closedOn || (known !== null && "error" in known)) return { address, deal: null, notes: errors };
  const notes = [
    !home.isPlaceKnown ? "No town or ZIP code, so sales nearby cannot be matched to it." : null,
    wrong.email === undefined ? null : `Email "${read.email}" cannot be read and is left blank.`,
    wrong.phone === undefined ? null : `Phone "${read.phone}" cannot be read and is left blank.`,
    known === null ? null : known.doNotContact ? `Goes to your client ${known.name}, who is marked "Do not contact".` : known.stage === "closed" ? `Goes to your client ${known.name}.` : `Goes to your client ${known.name}. Reminders start once their stage is Closed.`,
  ].filter((text): text is string => text !== null);
  return { address, notes, deal: { clientName: read.name, email, phone, client: known === null ? null : { id: known.id, name: known.name }, deal: { address, locality, closedOn, agent: tidy(cell("agent"), MAX_AGENT_LENGTH) } } };
}

const isSamePerson = (a: NewDeal, b: NewDeal): boolean => {
  if (a.client !== null || b.client !== null) return a.client?.id === b.client?.id;
  return a.email !== "" && b.email !== "" ? sameText(a.email, b.email) : sameText(a.clientName, b.clientName);
};
const isSameDealHome = (a: Pick<PastDeal, "address" | "locality">, b: Pick<PastDeal, "address" | "locality">): boolean => isSameHome(homeOfDeal(a), homeOfDeal(b));

/** Two people under one name or one email address would be added as one. */
function conflictWith(earlier: readonly (CheckedRow<NewDeal> & { comparable: NewDeal })[], deal: NewDeal): string | null {
  const isElsewhere = (other: NewDeal): boolean => other.client?.id !== deal.client?.id;
  const namesakes = earlier.filter(({ comparable }) => sameText(comparable.clientName, deal.clientName));
  const namesake = namesakes.find(({ comparable }) => isOther(comparable.email, deal.email));
  if (namesake) return `Row ${namesake.line} has the same name with another email address. Add something to tell them apart.`;
  const split = namesakes.find(({ comparable }) => isElsewhere(comparable));
  if (split) return `Row ${split.line} has the same name and goes to another client. Give both the same email address, or add something to tell them apart.`;
  const sharing = deal.email === "" ? undefined : earlier.find(({ comparable }) => sameText(comparable.email, deal.email) && (isElsewhere(comparable) || (deal.client === null && !sameText(comparable.clientName, deal.clientName))));
  return sharing ? `Row ${sharing.line} has the same email address with another name. Leave the email address out of one of them.` : null;
}

/** Every row of the file, checked and in its order. */
export function checkDealRows(table: CsvTable, options: DealCheckOptions): CheckedRow<NewDeal>[] {
  return table.rows.reduce<CheckedRow<NewDeal>[]>((checked, { line, cells }) => {
    const { address, deal, notes } = readDeal(cells, options);
    const row = (status: RowStatus, comparable: NewDeal | null, texts: string[]) => [...checked, { line, status, comparable, address, notes: texts }];
    if (deal === null) return row("error", null, notes);
    const earlier = checked.filter((entry): entry is CheckedRow<NewDeal> & { comparable: NewDeal } => entry.comparable !== null && entry.status === "ready");
    const twin = earlier.find(({ comparable }) => isSamePerson(comparable, deal) && isSameDealHome(comparable.deal, deal.deal) && comparable.deal.closedOn === deal.deal.closedOn);
    if (twin) return row("duplicate", deal, [`Same as row ${twin.line}.`, ...notes]);
    const own = options.clients.find(({ id }) => id === deal.client?.id)?.pastDeals ?? [];
    if (own.some((known) => isSameDealHome(known, deal.deal) && known.closedOn === deal.deal.closedOn)) return row("duplicate", deal, ["Already in your past deals."]);
    if (own.length + earlier.filter(({ comparable }) => isSamePerson(comparable, deal)).length >= MAX_DEALS) return row("error", null, [`This client has ${MAX_DEALS} past deals, which is as many as can be kept.`]);
    const conflict = conflictWith(earlier, deal);
    return conflict === null ? row("ready", deal, notes) : row("error", null, [conflict]);
  }, []);
}

/** The clients with the deals added, or why they cannot be. All of them are added or none. */
export function addDeals(clients: readonly Client[], deals: readonly NewDeal[], now: Date, newId: () => string): { clients: Client[] } | { error: string } {
  let list = [...clients];
  for (const { clientName, email, phone, client: shown, deal } of deals) {
    // The client the row was shown with, whatever the rows before it have changed.
    const known = list.find(({ id }) => id === shown?.id) ?? clientFor(list, clientName, email);
    if (known !== null && "error" in known) return known;
    const details = { ...EMPTY_CLIENT, name: clientName, email, phone, goal: "buy", stage: "closed" } as const;
    const id = known?.id ?? newId();
    if (known === null) {
      const wrong = clientErrors(list, details, null);
      const problem = wrong.list ?? wrong.name;
      if (problem !== undefined) return { error: problem };
      list = addClient(list, details, id, now);
    }
    list = list.map((client) => {
      if (client.id !== id) return client;
      const own = client.pastDeals ?? [];
      if (own.some((there) => isSameDealHome(there, deal) && there.closedOn === deal.closedOn)) return client;
      return { ...withDeals(client, [...own, { ...deal, id: newId() }]), email: client.email || email, phone: client.phone || phone };
    });
  }
  return { clients: list };
}
