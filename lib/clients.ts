/**
 * lib/clients.ts
 *
 * An agency's own client list: who the client is, how to reach them, what
 * they want to do, which properties are theirs and what happens next. Every
 * word is typed in by the user. The list is kept in this browser, one per
 * signed-in account; nothing here is sent to the client or to a server.
 *
 * Homes are linked by id, so renaming a client or a home breaks nothing. A
 * home belongs to one client at a time.
 *
 * A past client also has the homes they bought (lib/pastDeals.ts), the day they
 * were last contacted, and whether they asked not to be.
 *
 * Stored data is external data: every field is checked on the way in, and a
 * damaged entry is left out without costing the rest.
 */

import { isWithoutWishes, parseWishes, type BuyerWishes } from "./buyerWishes";
import { dueState, type DueState } from "./followUps";
import { groupBy } from "./groupBy";
import { MAX_KEPT } from "./keptLimit";
import { parsePastDeals, type PastDeal } from "./pastDeals";
import type { PropertyRecord } from "./propertyRecords";
import type { SellerChoice } from "./viewUrl";
import type { WorkspaceViewKey } from "./workspaceNav";

export const clientsKey = (accountId: string | null): string => `evalative.clients.v1:${encodeURIComponent(accountId ?? "guest")}`;

export const MAX_CLIENTS = MAX_KEPT;
export const MAX_CLIENT_NAME_LENGTH = 80;
export const MAX_CONTACT_LENGTH = 120;
export const MAX_NEXT_STEP_LENGTH = 140;
export const MAX_CLIENT_NOTES_LENGTH = 2000;

export const CLIENT_STAGES = { new: "New", working: "Working on it", decided: "Decided", closed: "Closed" } as const;
export type ClientStage = keyof typeof CLIENT_STAGES;
export const CLIENT_STAGE_KEYS = Object.keys(CLIENT_STAGES) as ClientStage[];

export const CLIENT_GOALS = { unsure: "Not sure yet", sell: "Sell", buy: "Buy", invest: "Invest", rent: "Rent it out", renovate: "Renovate", refinance: "Other" } as const;
export type ClientGoal = keyof typeof CLIENT_GOALS;
export const CLIENT_GOAL_KEYS = Object.keys(CLIENT_GOALS) as ClientGoal[];

/** What the user can write about a client. */
export interface ClientDetails {
  name: string;
  email: string;
  phone: string;
  goal: ClientGoal;
  stage: ClientStage;
  nextStep: string;
  /** YYYY-MM-DD, or null when no day was chosen. */
  nextStepOn: string | null;
  /** For the agency only: never printed. */
  notes: string;
}

export interface Client extends ClientDetails {
  id: string;
  propertyIds: string[];
  /** The user chose to leave their name off reports. */
  isUnnamed?: true;
  /** What they bought with the agency; absent without any. */
  pastDeals?: PastDeal[];
  /** They asked not to be contacted: no reminder is ever shown about them. */
  doNotContact?: true;
  /** The day the agent last marked them as contacted, YYYY-MM-DD. */
  contactedOn?: string;
  /** What they are looking for, whatever else they do with the agency: a seller often buys too. */
  buying?: BuyerWishes;
  /** ISO time the client was added. */
  addedAt: string;
}

export const EMPTY_CLIENT: ClientDetails = { name: "", email: "", phone: "", goal: "unsure", stage: "new", nextStep: "", nextStepOn: null, notes: "" };

const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const FEWEST_PHONE_DIGITS = 7;

const tidy = (text: string, max: number): string => text.replace(/\s+/g, " ").trim().slice(0, max);
export const EARLIEST_CLOSING = "1950-01-01";
const isDay = (value: unknown): value is string => typeof value === "string" && DAY.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
const hasKey = <T extends object>(options: T, value: unknown): value is keyof T => typeof value === "string" && Object.prototype.hasOwnProperty.call(options, value);

function tidyDetails(details: ClientDetails): ClientDetails {
  const nextStep = tidy(details.nextStep, MAX_NEXT_STEP_LENGTH);
  return {
    name: tidy(details.name, MAX_CLIENT_NAME_LENGTH),
    email: tidy(details.email, MAX_CONTACT_LENGTH),
    phone: tidy(details.phone, MAX_CONTACT_LENGTH),
    goal: details.goal,
    stage: details.stage,
    nextStep,
    // A day with nothing to do on it would show as overdue for no reason.
    nextStepOn: nextStep !== "" && isDay(details.nextStepOn) ? details.nextStepOn : null,
    notes: details.notes.trim().slice(0, MAX_CLIENT_NOTES_LENGTH),
  };
}

export type ClientErrors = Partial<Record<"name" | "email" | "phone" | "list", string>>;

/** Whether a client on the list is looked after by the same person as the one being saved. */
export type IsSamePerson = (client: Client) => boolean;
const everybody: IsSamePerson = () => true;

/**
 * One message per field that cannot be saved. `id` is the client being changed, or null for a new one.
 * `isSamePerson`: where work is kept apart, two agents can each have a client of one name.
 */
export function clientErrors(list: readonly Client[], details: ClientDetails, id: string | null, isSamePerson: IsSamePerson = everybody): ClientErrors {
  const { name, email, phone } = tidyDetails(details);
  const errors: ClientErrors = {};
  if (name === "") errors.name = "Enter the client's name.";
  // The property list filters by name, so two clients cannot share one.
  else if (list.some((client) => client.id !== id && client.name.toLowerCase() === name.toLowerCase() && isSamePerson(client))) errors.name = "You already have a client with this name. Add something to tell them apart.";
  if (email !== "" && !EMAIL_SHAPE.test(email)) errors.email = "This does not look like an email address.";
  if (phone !== "" && phone.replace(/\D/g, "").length < FEWEST_PHONE_DIGITS) errors.phone = "This does not look like a phone number.";
  if (id === null && list.length >= MAX_CLIENTS) errors.list = `You can keep up to ${MAX_CLIENTS.toLocaleString("en-US")} clients. Remove one to add another.`;
  return errors;
}

const isValid = (...client: Parameters<typeof clientErrors>): boolean => Object.keys(clientErrors(...client)).length === 0;

/** The list with a client added. Call clientErrors first; one that cannot be saved leaves it unchanged. */
export function addClient(list: readonly Client[], details: ClientDetails, id: string, now: Date, isSamePerson?: IsSamePerson): Client[] {
  if (!isValid(list, details, null, isSamePerson)) return [...list];
  return [...list, { ...tidyDetails(details), id, propertyIds: [], addedAt: now.toISOString() }];
}

export function updateClient(list: readonly Client[], id: string, details: ClientDetails, isSamePerson?: IsSamePerson): Client[] {
  if (!isValid(list, details, id, isSamePerson)) return [...list];
  return list.map((client) => (client.id === id ? { ...client, ...tidyDetails(details) } : client));
}

/** What was changed in a form, put on top of the client as they are now: another tab may have changed the rest since the form opened. */
export function withEdits(opened: ClientDetails, draft: ClientDetails, current: ClientDetails): ClientDetails {
  const keys = Object.keys(EMPTY_CLIENT) as (keyof ClientDetails)[];
  return { ...current, ...Object.fromEntries(keys.filter((key) => draft[key] !== opened[key]).map((key) => [key, draft[key]])) };
}

/** Whether reports for their homes say who they were prepared for. */
export const nameInReports = (list: readonly Client[], id: string, isNamed: boolean): Client[] =>
  list.map((client) => {
    if (client.id !== id) return client;
    const { isUnnamed: _was, ...rest } = client;
    return isNamed ? rest : { ...rest, isUnnamed: true };
  });

/** Whether reminders about them are shown at all. */
export const allowContact = (list: readonly Client[], id: string, isAllowed: boolean): Client[] =>
  list.map((client) => {
    if (client.id !== id) return client;
    const { doNotContact: _was, ...rest } = client;
    return isAllowed ? rest : { ...rest, doNotContact: true };
  });

/** The day they were last contacted; null takes it away again. */
export const markContacted = (list: readonly Client[], id: string, day: string | null): Client[] =>
  list.map((client) => {
    if (client.id !== id) return client;
    const { contactedOn: _was, ...rest } = client;
    return day === null ? rest : { ...rest, contactedOn: day };
  });

/** What they are looking for; null, or nothing in it, takes it away. */
export const withBuying = (list: readonly Client[], id: string, wishes: BuyerWishes | null): Client[] =>
  list.map((client) => {
    if (client.id !== id) return client;
    const { buying: _was, ...rest } = client;
    return wishes === null || isWithoutWishes(wishes) ? rest : { ...rest, buying: wishes };
  });

export const withDeals = (client: Client, deals: readonly PastDeal[]): Client => {
  const { pastDeals: _was, ...rest } = client;
  return deals.length === 0 ? rest : { ...rest, pastDeals: [...deals] };
};
export const removeDeal = (list: readonly Client[], id: string, dealId: string): Client[] =>
  list.map((client) => (client.id === id ? withDeals(client, (client.pastDeals ?? []).filter((deal) => deal.id !== dealId)) : client));

/** Their homes stay in the workspace; only the link goes. */
export const removeClient = (list: readonly Client[], id: string): Client[] => list.filter((client) => client.id !== id);

/** Files a home under a client, taking it from whoever had it. A null client only takes it away. */
export function assignProperty(list: readonly Client[], propertyId: string, clientId: string | null): Client[] {
  return list.map((client) => {
    const others = client.propertyIds.filter((id) => id !== propertyId);
    if (client.id === clientId) return { ...client, propertyIds: [...others, propertyId] };
    return others.length === client.propertyIds.length ? client : { ...client, propertyIds: others };
  });
}

/** Who has each property, worked out once for a list: pages ask it of thousands of properties. A list is never changed, only replaced. */
const holders = new WeakMap<readonly Client[], ReadonlyMap<string, readonly Client[]>>();
function holdersIn(list: readonly Client[]): ReadonlyMap<string, readonly Client[]> {
  const known = holders.get(list) ?? groupBy(list, ({ propertyIds }) => propertyIds);
  holders.set(list, known);
  return known;
}

export const clientOfProperty = (list: readonly Client[], propertyId: string | null): Client | null =>
  propertyId === null ? null : holdersIn(list).get(propertyId)?.[0] ?? null;

/** The records with each client's name on their homes. A home not filed here keeps the group its account gave it. */
export function withClientNames(records: readonly PropertyRecord[], list: readonly Client[]): PropertyRecord[] {
  // From the end, so a home two clients name stays with the first, as in clientOfProperty.
  const names = new Map([...list].reverse().flatMap(({ name, propertyIds }) => propertyIds.map((id) => [id, name] as const)));
  return records.map((record) => {
    const name = names.get(record.id);
    return name === undefined ? record : { ...record, client: name };
  });
}

export interface ClientRow {
  client: Client;
  homes: PropertyRecord[];
  /** Sum of the values that are known; null when none is. */
  totalValue: number | null;
  valuedCount: number;
  due: DueState | null;
}

const isOpenClient = (client: Client): boolean => client.stage !== "closed";
const sortDay = (client: Client): string => client.nextStepOn ?? "9999";
/** Made once, for thousands of names. */
const NAME_ORDER = new Intl.Collator("en", { sensitivity: "base" });

/** Each client with their homes: open ones first, the next step that is due soonest at the top, then by name. */
export function clientRows(list: readonly Client[], records: readonly PropertyRecord[], today: string): ClientRow[] {
  // In the order of the records, as they were always listed.
  const places = new Map(records.map(({ id }, index) => [id, index]));
  const homesOf = ({ propertyIds }: Client): PropertyRecord[] =>
    Array.from(new Set(propertyIds.flatMap((id) => places.get(id) ?? []))).sort((a, b) => a - b).map((index) => records[index]);
  return [...list]
    .sort((a, b) => Number(isOpenClient(b)) - Number(isOpenClient(a)) || sortDay(a).localeCompare(sortDay(b)) || NAME_ORDER.compare(a.name, b.name))
    .map((client) => {
      const homes = homesOf(client);
      const values = homes.flatMap((home) => (home.value === null ? [] : [home.value]));
      return {
        client,
        homes,
        totalValue: values.length > 0 ? values.reduce((sum, value) => sum + value, 0) : null,
        valuedCount: values.length,
        due: dueState({ dueOn: client.nextStepOn, isDone: !isOpenClient(client) }, today),
      };
    });
}

export interface ClientTotals {
  openCount: number;
  homeCount: number;
  totalValue: number | null;
  valuedCount: number;
  /** Next steps due today or earlier. */
  dueCount: number;
}

/** Totals over the open clients; closed ones are history. */
export function clientTotals(rows: readonly ClientRow[]): ClientTotals {
  const open = rows.filter((row) => isOpenClient(row.client));
  const valuedCount = open.reduce((sum, row) => sum + row.valuedCount, 0);
  return {
    openCount: open.length,
    homeCount: open.reduce((sum, row) => sum + row.homes.length, 0),
    totalValue: valuedCount > 0 ? open.reduce((sum, row) => sum + (row.totalValue ?? 0), 0) : null,
    valuedCount,
    dueCount: open.filter((row) => row.due !== null && row.due.tone !== "later").length,
  };
}

/** Clients whose name, contact details or homes contain the text. */
export function searchClients(rows: readonly ClientRow[], text: string): ClientRow[] {
  const wanted = text.trim().toLowerCase();
  if (wanted === "") return [...rows];
  return rows.filter(({ client, homes }) => [client.name, client.email, client.phone, ...(client.pastDeals ?? []).map(({ address }) => address), ...homes.flatMap((home) => [home.title, home.locality])].join(" ").toLowerCase().includes(wanted));
}

/** The number a phone can dial, without an extension; null when there is none. */
export function dialNumber(phone: string): string | null {
  const digits = phone.split(/x|ext/i)[0].replace(/(?!^\s*\+)[^\d]/g, "").trim();
  return digits.replace(/\D/g, "").length < FEWEST_PHONE_DIGITS ? null : digits;
}

/** A message for the agent to look over in their own mail program, which is the only thing that can send it. */
export const mailDraft = (email: string, subject: string, body: string): string =>
  `${email === "" ? "mailto:" : mailLink(email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body.replace(/\r?\n/g, "\r\n"))}`;

/** Only an address: anything after a "?" would otherwise fill in the message too. */
export const mailLink = (email: string): string => `mailto:${encodeURIComponent(email).replace("%40", "@")}`;

export interface GoalTool {
  view: WorkspaceViewKey;
  /** The seller advice opens on this one. */
  decision?: SellerChoice;
  label: string;
}

/** The tool for the conversation the client's goal leads to. A buyer's property opens its analysis like any other. */
export const GOAL_TOOL: Record<ClientGoal, GoalTool | null> = {
  unsure: { view: "capital_decision", decision: "all", label: "Seller advice" },
  sell: { view: "capital_decision", decision: "renovate_vs_sell", label: "Seller advice" },
  rent: { view: "capital_decision", decision: "sell_vs_rent", label: "Seller advice" },
  renovate: { view: "capital_decision", decision: "renovate_vs_sell", label: "Seller advice" },
  buy: null,
  invest: { view: "financial", label: "Investment returns" },
  refinance: null,
};

const asText = (value: unknown): string => (typeof value === "string" ? value : "");

function parseClient(raw: unknown): Client | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const details = tidyDetails({
    name: asText(r.name),
    email: asText(r.email),
    phone: asText(r.phone),
    goal: hasKey(CLIENT_GOALS, r.goal) ? r.goal : "unsure",
    stage: hasKey(CLIENT_STAGES, r.stage) ? r.stage : "new",
    nextStep: asText(r.nextStep),
    nextStepOn: isDay(r.nextStepOn) ? r.nextStepOn : null,
    notes: asText(r.notes),
  });
  if (typeof r.id !== "string" || r.id === "" || details.name === "") return null;
  const propertyIds = Array.isArray(r.propertyIds) ? r.propertyIds.filter((id): id is string => typeof id === "string" && id !== "") : [];
  const addedAt = typeof r.addedAt === "string" && !Number.isNaN(Date.parse(r.addedAt)) ? r.addedAt : new Date(0).toISOString();
  const pastDeals = parsePastDeals(r.pastDeals);
  const buying = parseWishes(r.buying);
  // An address that is not one must never become a link.
  return { ...details, email: EMAIL_SHAPE.test(details.email) ? details.email : "", id: r.id, propertyIds, ...(r.isUnnamed === true && { isUnnamed: true }), ...(pastDeals.length > 0 && { pastDeals }), ...(r.doNotContact === true && { doNotContact: true }), ...(isDay(r.contactedOn) && { contactedOn: r.contactedOn }), ...(buying !== undefined && { buying }), addedAt };
}

/** The stored list. Damaged and repeated clients are dropped, and a home claimed twice stays with the first. */
export function parseClients(raw: string | null): Client[] {
  try {
    const stored: unknown = JSON.parse(raw ?? "null");
    if (!Array.isArray(stored)) return [];
    const clientIds = new Set<string>();
    const claimed = new Set<string>();
    const isFirst = (seen: Set<string>, id: string): boolean => !seen.has(id) && Boolean(seen.add(id));
    return stored
      .map(parseClient)
      .filter((client): client is Client => client !== null && isFirst(clientIds, client.id))
      .slice(0, MAX_KEPT)
      .map((client) => ({ ...client, propertyIds: client.propertyIds.filter((id) => isFirst(claimed, id)) }));
  } catch {
    return [];
  }
}
