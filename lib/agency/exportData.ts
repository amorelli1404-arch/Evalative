/**
 * lib/agency/exportData.ts
 *
 * Everything somebody has saved, as files to take away: one complete file as
 * it is stored, and a table for each kind of record that a spreadsheet opens.
 * An agency's records and those of one browser have the same shape, so both
 * go through here.
 *
 * The tables leave an unknown figure empty. A property starts out with
 * figures nobody entered; those are not written as if somebody had.
 */

import { adjustmentText, ratesText } from "../adjustmentRates";
import { searchText } from "../buyerSearch";
import { OPPORTUNITY_RULES, type DecidedOpportunity } from "../agencyOpportunities";
import type { AgencyState, NewRecord } from "../api/agency";
import type { Alert, DecisionJournalEntry, PortfolioSummary, Property, SavedReport } from "../api/client";
import type { Lead } from "../api/leads";
import { ACTIVITY_KINDS, ACTIVITY_KIND_KEYS, OFFER_STATUSES, type ActivityCounts } from "../buyerActivity";
import { CLIENT_GOALS, CLIENT_STAGES, clientOfProperty, parseClients, type Client } from "../clients";
import { toCsv, type CsvValue } from "../csvWrite";
import { enteredFigures, readConfirmedFigures } from "../enteredFigures";
import { parseFollowUps } from "../followUps";
import { CONTACT_LABELS, LEAD_SOURCES, LEAD_STATUSES, clientOfLead, memberName } from "../leads";
import { LISTING_DATES, LISTING_DATE_KEYS, PRICE_OPTIONS, PRICE_OPTION_KEYS, parseListings, stageText, type PriceOption } from "../listings";
import { localRow, readLocalProperties, type LocalProperty } from "../localPortfolio";
import { OFF_STATUSES, parseMarketRecords } from "../marketRecords";
import type { NetSheetCosts } from "../netSheet";
import { DECISIONS_NAME, WATCHED_AREAS_NAME, isDecided, onTeam, parseDecisions, parseWatchedAreas, type OpportunityDecision, type TeamMember } from "../opportunityDecisions";
import { readPropertyFacts, type FactStore } from "../propertyFacts";
import { profitBook } from "../profit/agentProfit";
import { COST_KINDS, ESTIMATE_NOTE, SPLIT_BASES, type ProfitRecords } from "../profit/types";
import { totalOf } from "../recordedActivity";
import type { TextFile } from "../zipFile";
import { firstApproval, parseValuations, type Valuation } from "../valuations";
import type { RecordKind } from "./sharedKeys";
import { nameToPick, sharedNames } from "./teamNames";

export interface ExportSource {
  /** ISO time. */
  exportedAt: string;
  agency: Pick<AgencyState, "agency" | "team" | "teams"> | null;
  /** What reports print as their author; null when nothing was filled in. */
  branding: unknown;
  records: readonly NewRecord[];
  homes: readonly Property[];
  portfolio: PortfolioSummary | null;
  alerts: readonly Alert[];
  decisions: readonly { propertyId: string; entries: readonly DecisionJournalEntry[] }[];
  reports: readonly SavedReport[];
  /** What owners entered about closed deals, splits and costs. Only an owner's download has it. */
  profit: ProfitRecords | null;
  /** Every lead the service sends this person. Null outside an agency, and where the service has no leads. */
  leads: readonly Lead[] | null;
  /** Who looks after what in an agency: `${kind}~${key}` of a record to a member, or null for nobody. A home that was looked up says it itself. */
  people: Readonly<Record<string, string | null>> | null;
}

export const COMPLETE_FILE = "everything.json";

/** True when nobody has saved anything yet. */
export const isNothingSaved = ({ agency, branding, records, homes, alerts, reports }: ExportSource): boolean =>
  agency === null && branding === null && records.length + homes.length + alerts.length + reports.length === 0;

interface Table {
  name: string;
  headers: readonly string[];
  rows: readonly (readonly CsvValue[])[];
}

/** The records as the dashboard itself reads them, and the names their ids stand for. */
interface Library {
  source: ExportSource;
  /** What Opportunities lists now. It is worked out and never stored, so it is not part of the source. */
  current: readonly DecidedOpportunity[];
  team: readonly TeamMember[];
  clients: readonly Client[];
  valuations: readonly Valuation[];
  local: readonly LocalProperty[];
  /** The figures kept beside a property, under the names the dashboard stores them by. */
  slots: FactStore;
  clientName: (id: string | null) => string | null;
  propertyName: (id: string | null) => string | null;
  /** The team a member is in now, by name. */
  teamName: (memberId: string | null | undefined) => string | null;
  /** For under PERSON_HEADERS: who looks after a record. Empty cells for nobody, for somebody who left, and while the record is not saved. */
  recordCells: (kind: RecordKind, id: string) => CsvValue[];
  /** The same for a home that was looked up. */
  homeCells: (home: Property) => CsvValue[];
}

const textOf = (records: readonly NewRecord[], kind: RecordKind): string => JSON.stringify(records.filter((record) => record.kind === kind).map((record) => record.data));
/** The same for one of the lists that share a kind. */
const listTextOf = (records: readonly NewRecord[], name: string): string => JSON.stringify(records.filter(({ kind, key }) => kind === "report" && key.startsWith(`${name}~`)).map(({ data }) => data));
const homeAddress = (home: Property): string => `${home.address_line1}, ${home.city}, ${home.state} ${home.zip_code}`;

function slotsOf(records: readonly NewRecord[]): FactStore {
  const texts = new Map(records.filter((record) => record.kind === "property_work").map((record) => [record.key, record.data.text]));
  const textAt = (key: string): string | null => {
    const text = texts.get(key);
    return typeof text === "string" ? text : null;
  };
  return { getItem: textAt, setItem: () => undefined, removeItem: () => undefined };
}

/** The last two columns of what somebody can look after. */
const PERSON_HEADERS = ["Looked after by", "Team"];
/** Columns that only an agency's files have. */
const inAgency = ({ source }: Pick<Library, "source">, columns: readonly CsvValue[]): CsvValue[] => (source.agency === null ? [] : [...columns]);
const headersInAgency = ({ source }: Library, headers: readonly string[]): string[] => (source.agency === null ? [] : [...headers]);

function peopleOf(source: ExportSource): Pick<Library, "teamName" | "recordCells" | "homeCells"> {
  const team = source.agency?.team ?? [];
  const shared = sharedNames(team);
  const members = new Map(team.map((person) => [person.id, person]));
  const teamNames = new Map((source.agency?.teams ?? []).map(({ id, name }) => [id, name]));
  const teamName = (memberId: string | null | undefined): string | null => teamNames.get(members.get(memberId ?? "")?.team_id ?? "") ?? null;
  const cellsOf = (memberId: string | null | undefined): CsvValue[] => {
    const person = members.get(memberId ?? "");
    return inAgency({ source }, [person === undefined ? null : nameToPick(person, shared), teamName(memberId)]);
  };
  return { teamName, recordCells: (kind, id) => cellsOf(source.people?.[`${kind}~${encodeURIComponent(id)}`]), homeCells: (home) => cellsOf(home.assigned_to) };
}

function libraryOf(source: ExportSource, current: readonly DecidedOpportunity[]): Library {
  const { records, homes } = source;
  const clients = parseClients(textOf(records, "client"));
  const local = readLocalProperties({ getItem: () => textOf(records, "property"), setItem: () => undefined });
  const clientNames = new Map(clients.map((client) => [client.id, client.name]));
  const propertyNames = new Map([...local.map((property): [string, string] => [property.id, property.name]), ...homes.map((home): [string, string] => [home.id, homeAddress(home)])]);
  return {
    ...peopleOf(source),
    source, current, clients, local,
    team: (source.agency?.team ?? []).map(({ id, name, email }) => ({ id, name: name || email })),
    valuations: parseValuations(textOf(records, "valuation")),
    slots: slotsOf(records),
    clientName: (id) => (id === null ? null : clientNames.get(id) ?? null),
    propertyName: (id) => (id === null ? null : propertyNames.get(id) ?? null),
  };
}

const PRICE_HEADERS = PRICE_OPTION_KEYS.map((key) => PRICE_OPTIONS[key]);
const priceCells = (prices: Record<PriceOption, number | null>): CsvValue[] => PRICE_OPTION_KEYS.map((key) => prices[key]);
const COST_HEADERS = ["Mortgage payoff", "Commission %", "Closing costs", "Other costs"];
const costCells = ({ mortgagePayoff, commissionPercent, closingCosts, otherCosts }: NetSheetCosts): CsvValue[] => [mortgagePayoff, commissionPercent, closingCosts, otherCosts];
const SALE_KINDS = { sold: "Sold", asking: "For sale", held: "Under contract or not yet for sale" } as const;

const WISH_HEADERS = ["Looking from", "Looking up to", "Looking in", "Bedrooms wanted", "Bathrooms wanted", "Square feet wanted", "Home types wanted", "Wishes noted on"];
const wishCells = ({ buying }: Client): CsvValue[] => (buying === undefined ? WISH_HEADERS.map(() => null)
  : [buying.minPrice, buying.maxPrice, buying.areas.join("; "), buying.minBedrooms, buying.minBathrooms, buying.minSqft, buying.propertyTypes.join("; "), buying.notedOn]);

function clientTable(library: Library): Table {
  const { clients, propertyName, recordCells } = library;
  return {
    name: "clients.csv",
    headers: ["Client ID", "Name", "Email", "Phone", "Goal", "Stage", "Next step", "Next step due", "Properties", "Notes", "Added", "Do not contact", "Last contacted", ...WISH_HEADERS, ...headersInAgency(library, PERSON_HEADERS)],
    rows: clients.map((client) => [
      client.id, client.name, client.email, client.phone, CLIENT_GOALS[client.goal], CLIENT_STAGES[client.stage], client.nextStep, client.nextStepOn,
      client.propertyIds.map((id) => propertyName(id) ?? id).join("; "), client.notes, client.addedAt, client.doNotContact === true, client.contactedOn, ...wishCells(client), ...recordCells("client", client.id),
    ]),
  };
}

function dealTable({ clients }: Library): Table {
  return {
    name: "past-deals.csv",
    headers: ["Client ID", "Client", "Address", "City, state and ZIP", "Closed on", "Agent"],
    rows: clients.flatMap(({ id, name, pastDeals = [] }) => pastDeals.map((deal) => [id, name, deal.address, deal.locality, deal.closedOn, deal.agent])),
  };
}

/** What somebody wrote last; a later message can be empty. */
const lastMessage = ({ messages }: Lead): string | null =>
  [...messages].sort((a, b) => b.received_at.localeCompare(a.received_at)).find(({ message }) => message !== null && message.trim() !== "")?.message ?? null;

function leadTable(library: Library): Table {
  const { source, clients, propertyName, teamName } = library;
  const listings = parseListings(textOf(source.records, "listing"));
  return {
    name: "leads.csv",
    headers: ["Lead ID", "Received", "Name", "Email", "Phone", "Property address", "ZIP", "Source", "Status", "With", "Answered on", "Answered how", "Answered by", "Latest message", "Client", "Listing", ...headersInAgency(library, ["Team"])],
    rows: (source.leads ?? []).map((lead) => [
      lead.id, lead.created_at, lead.name, lead.email, lead.phone, lead.property_address, lead.zip, LEAD_SOURCES[lead.source], LEAD_STATUSES[lead.status], lead.holder && memberName(lead.holder, null),
      lead.answered_at, lead.answered_how && CONTACT_LABELS[lead.answered_how].choice, lead.answered_by && memberName(lead.answered_by, null), lastMessage(lead),
      clientOfLead(clients, lead.client_key)?.name, propertyName(listings.find(({ id }) => encodeURIComponent(id) === lead.listing_key)?.propertyId ?? null),
      ...inAgency(library, [teamName(lead.holder?.id)]),
    ]),
  };
}

function listingTable(library: Library): Table {
  const { source, clientName, propertyName, recordCells } = library;
  return {
    name: "listings.csv",
    headers: [
      "Listing ID", "Property ID", "Property", "Client ID", "Client", "Agent", "Stage", "List price", ...PRICE_HEADERS, ...LISTING_DATE_KEYS.map((key) => LISTING_DATES[key]),
      "Ended on", "First listed for", "Sold price", "Quiet week confirmed on", "Next task", "Next task due", ...COST_HEADERS, "Typical days on market", "Notes", "Added", "Changed", ...headersInAgency(library, PERSON_HEADERS),
    ],
    rows: parseListings(textOf(source.records, "listing")).map((listing) => [
      listing.id, listing.propertyId, propertyName(listing.propertyId), listing.clientId, clientName(listing.clientId), listing.agent, stageText(listing), listing.listPrice,
      ...priceCells(listing.prices), ...LISTING_DATE_KEYS.map((key) => listing[key]),
      listing.endedOn, listing.originalPrice, listing.soldPrice, listing.quietOn, listing.nextTask, listing.nextTaskOn, ...costCells(listing.costs), listing.typicalDaysEntered, listing.notes, listing.addedAt, listing.updatedAt, ...recordCells("listing", listing.id),
    ]),
  };
}

function priceTable({ source, propertyName }: Library): Table {
  return {
    name: "price-history.csv",
    headers: ["Listing ID", "Property", "List price", "Saved on"],
    rows: parseListings(textOf(source.records, "listing")).flatMap(({ id, propertyId, priceHistory = [] }) => priceHistory.map(({ on, price }) => [id, propertyName(propertyId), price, on])),
  };
}

function activityTable({ source, propertyName, clientName }: Library): Table {
  return {
    name: "buyer-activity.csv",
    headers: ["Listing ID", "Property", "What", "Day", "Buyer", "Offer amount", "Offer status", "Answer by", "Note"],
    rows: parseListings(textOf(source.records, "listing")).flatMap(({ id, propertyId, activity = [] }) => activity.map((entry) => [
      id, propertyName(propertyId), ACTIVITY_KINDS[entry.kind], entry.on, clientName(entry.clientId ?? null), entry.amount, entry.status && OFFER_STATUSES[entry.status], entry.answerBy, entry.note,
    ])),
  };
}

/** A 0 is one only in a week that was confirmed as quiet; next to other entries that kind was just not recorded. */
const weekCells = (week: ActivityCounts | null): CsvValue[] => ACTIVITY_KIND_KEYS.map((kind) => (week === null || (week[kind] === 0 && totalOf(week) > 0) ? null : week[kind]));

function updateTable({ source, propertyName }: Library): Table {
  return {
    name: "seller-updates.csv",
    headers: ["Listing ID", "Property", "Prepared on", "From", "To", "List price", "Days on market", "Inquiries in the week", "Showings in the week", "Offers in the week", "Note", "Next steps"],
    rows: parseListings(textOf(source.records, "listing")).flatMap(({ id, propertyId, sellerUpdates = [] }) => sellerUpdates.map((update) => [
      id, propertyName(propertyId), update.on, update.from, update.to, update.listPrice, update.daysOnMarket, ...weekCells(update.week), update.note, update.steps.join("; "),
    ])),
  };
}

function valuationTable(library: Library): Table {
  const { valuations, clientName, recordCells } = library;
  return {
    name: "valuations.csv",
    headers: [
      "Valuation ID", "Address", "City and state", "Property ID", "Client ID", "Client", "Agent", "Square feet", "Bedrooms", "Bathrooms", "Year built", "Property type",
      ...PRICE_HEADERS, "Recommended price", ...COST_HEADERS, "Comparables used", "Your rates", "Next steps", "Opening", ...PRICE_HEADERS.map((label) => `Why: ${label}`), "First approved on", "Approved on", "Last approved on", "Added", "Changed", ...headersInAgency(library, PERSON_HEADERS),
    ],
    rows: valuations.map(({ id, property, propertyId, clientId, agent, prices, recommended, costs, comparables, nextSteps, rates, opening, priceNotes, firstApprovedOn, earlierApprovals, approvedOn, approval, addedAt, updatedAt }) => [
      id, property.address, property.locality, propertyId, clientId, clientName(clientId), agent, property.sqft, property.bedrooms, property.bathrooms, property.yearBuilt, property.propertyType,
      ...priceCells(prices), recommended === null ? null : prices[recommended], ...costCells(costs), comparables.filter((comparable) => comparable.isIncluded).length, rates === undefined ? null : ratesText(rates), nextSteps.join("; "), opening, ...PRICE_OPTION_KEYS.map((key) => priceNotes?.[key]), firstApproval({ firstApprovedOn, approval, earlierApprovals }), approvedOn, approval?.on ?? null, addedAt, updatedAt, ...recordCells("valuation", id),
    ]),
  };
}

function comparableTable({ valuations }: Library): Table {
  return {
    name: "valuation-comparables.csv",
    headers: [
      "Valuation ID", "Valuation of", "Comparable", "Sold or for sale", "Price", "Sold on", "Square feet", "Bedrooms", "Bathrooms", "Miles away", "Property type", "Source",
      "Used", "Why it is left out", "Adjustments total", "Adjustments",
    ],
    rows: valuations.flatMap(({ id, property, comparables }) =>
      comparables.map((home) => [
        id, property.address, home.address, SALE_KINDS[home.kind], home.price, home.soldOn, home.sqft, home.bedrooms, home.bathrooms, home.distanceMiles, home.propertyType, home.source,
        home.isIncluded, home.leftOutReason, home.adjustments.length === 0 ? null : home.adjustments.reduce((total, { amount }) => total + amount, 0),
        // The reason comes first, so a deduction does not look like a formula.
        home.adjustments.map((entry) => `${adjustmentText(entry)}: ${entry.amount}`).join("; "),
      ])),
  };
}

function marketTable({ source }: Library): Table {
  return {
    name: "market-records.csv",
    headers: ["Record ID", "Address", "Area", "Status", "Price", "Sold on", "Square feet", "Bedrooms", "Bathrooms", "Days on market", "List price", "Original list price", "Price before", "Ended on", "Property type", "Last price before a cut", "Cut seen on", "Last confirmed for sale", "Source", "Imported on", "Listing office", "Latitude", "Longitude"],
    rows: parseMarketRecords(textOf(source.records, "market_record")).map((home) => [
      home.id, home.address, home.area, home.kind === "off" ? home.offStatus && OFF_STATUSES[home.offStatus] : SALE_KINDS[home.kind], home.price, home.soldOn, home.sqft, home.bedrooms, home.bathrooms, home.daysOnMarket,
      home.kind === "asking" ? home.price : home.listPrice, home.originalPrice, home.previousPrice, home.offOn, home.propertyType, home.lastCut?.from, home.lastCut?.seenOn, home.confirmedOn, home.source, home.importedOn, home.office, home.latitude, home.longitude,
    ]),
  };
}

/** The client and property an opportunity is about, by what is in its id. Null once they are deleted; an ended listing of a file, a lead and an area have neither. */
function subjectOf(id: string, { source, clients, clientName, propertyName }: Library): { client: string | null; property: string | null } | null {
  if (/^(ended|lead|share):/.test(id)) return { client: null, property: null };
  if (id.startsWith("past:")) {
    // Older ones were about one home of the client.
    const client = clients.find((one) => id === `past:${one.id}` || id.startsWith(`past:${one.id}:`));
    return client === undefined ? null : { client: client.name, property: propertyName(id.slice(`past:${client.id}:`.length)) };
  }
  if (id.startsWith("match:")) {
    const client = clients.find((one) => id === `match:${one.id}`);
    return client === undefined ? null : { client: client.name, property: null };
  }
  const listing = parseListings(textOf(source.records, "listing")).find((one) => one.id === id.slice(id.indexOf(":") + 1));
  return listing === undefined ? null : { client: clientName(listing.clientId), property: propertyName(listing.propertyId) };
}

/** A past client has one reminder now; what was decided before there was one is part of it (lib/agencyOpportunities.ts). */
const isAbout = ({ id }: OpportunityDecision, item: DecidedOpportunity): boolean => id === item.id || (item.kind === "past" && id.startsWith(`${item.id}:`));

/** The list as the page has it, then what was decided about opportunities that are on it no more. */
function opportunityTable(library: Library): Table {
  const { source, current, team, teamName } = library;
  const decisions = parseDecisions(listTextOf(source.records, DECISIONS_NAME));
  const listed = current.map((item): CsvValue[] => [
    item.id, OPPORTUNITY_RULES[item.kind].label, item.property, item.client, item.reason, item.evidence, item.source, item.asOf, item.nextStep, item.isDismissed ? "Dismissed" : item.isDone ? "Done" : "Open", item.assignee?.name,
    item.isSaved, item.isDismissed, item.doneOn, decisions.find(({ id }) => id === item.id)?.changedOn, ...inAgency(library, [teamName(item.assignee?.id)]),
  ]);
  const past = decisions.filter((decision) => isDecided(decision) && !current.some((item) => isAbout(decision, item))).flatMap(({ id, title, assignee, isSaved, dismissedKey, doneOn = null, changedOn }): CsvValue[][] => {
    const about = subjectOf(id, library);
    const person = onTeam(assignee, team);
    return about === null ? [] : [[id, title, about.property, about.client, null, null, null, null, null, "No longer listed", person?.name, isSaved, dismissedKey !== null, doneOn, changedOn, ...inAgency(library, [teamName(person?.id)])]];
  });
  return {
    name: "opportunities.csv",
    headers: ["Opportunity ID", "Opportunity", "Property", "Client", "Reason", "Evidence", "Source", "As of", "Next step", "Status", "Assigned to", "Saved", "Dismissed", "Done on", "Changed", ...headersInAgency(library, ["Team"])],
    rows: [...listed, ...past],
  };
}

function areaTable({ source }: Library): Table {
  return { name: "watched-areas.csv", headers: ["Area"], rows: parseWatchedAreas(listTextOf(source.records, WATCHED_AREAS_NAME)).map(({ area }) => [area]) };
}

function taskTable(library: Library): Table {
  const { source, propertyName, recordCells } = library;
  return {
    name: "tasks.csv",
    headers: ["Task ID", "Task", "Due", "Done", "Property ID", "Property", ...headersInAgency(library, PERSON_HEADERS)],
    rows: parseFollowUps(textOf(source.records, "task")).map((task) => [task.id, task.text, task.dueOn, task.isDone, task.propertyId, propertyName(task.propertyId), ...recordCells("task", task.id)]),
  };
}

/** A typed-in property, with only the figures somebody entered. */
function typedInRow(property: LocalProperty, { clients, slots, source, recordCells }: Library): CsvValue[] {
  const known = enteredFigures(property.assumptions, readConfirmedFigures(slots, property.id));
  const facts = readPropertyFacts(slots, property.id, new Date(source.exportedAt).getFullYear());
  const row = localRow(property);
  const isLoanKnown = known.price && known.loan;
  return [
    property.id, property.name, property.location, "Typed in", clientOfProperty(clients, property.id)?.name, known.price ? row.value : null, known.rent ? row.monthlyRent : null,
    isLoanKnown ? row.loanBalance : null, isLoanKnown ? row.equity : null, known.area ? row.sqft : null,
    facts.bedrooms, facts.bathrooms, facts.yearBuilt, facts.propertyType, facts.purchasePrice, property.savedAt, ...recordCells("property", property.id),
  ];
}

function lookedUpRow(home: Property, { clients, slots, source, homeCells }: Library): CsvValue[] {
  const figures = source.portfolio?.properties.find((entry) => entry.property_id === home.id);
  const facts = readPropertyFacts(slots, home.id, new Date(source.exportedAt).getFullYear());
  return [
    home.id, home.address_line1, `${home.city}, ${home.state} ${home.zip_code}`, "Looked up", clientOfProperty(clients, home.id)?.name, figures?.current_value, figures?.monthly_rent,
    figures?.mortgage_balance, figures?.estimated_equity, home.living_area_sqft,
    home.bedrooms ?? facts.bedrooms, home.bathrooms ?? facts.bathrooms, home.year_built ?? facts.yearBuilt, home.property_type ?? facts.propertyType, facts.purchasePrice, home.last_synced_at, ...homeCells(home),
  ];
}

function propertyTable(library: Library): Table {
  return {
    name: "properties.csv",
    headers: [
      "Property ID", "Name", "Location", "Typed in or looked up", "Client", "Value", "Monthly rent", "Mortgage balance", "Equity", "Square feet",
      "Bedrooms", "Bathrooms", "Year built", "Type", "Purchase price", "Figures from", ...headersInAgency(library, PERSON_HEADERS),
    ],
    rows: [...library.local.map((property) => typedInRow(property, library)), ...library.source.homes.map((home) => lookedUpRow(home, library))],
  };
}

const DECISION_NAMES: Record<DecisionJournalEntry["scenario_type"], string> = { renovation_roi: "Renovate", sell_vs_rent: "Sell or rent out", rent_vs_buy: "Rent or buy", refinance: "Refinance" };

function decisionTable({ source, propertyName }: Library): Table {
  return {
    name: "decisions.csv",
    headers: ["Property ID", "Property", "Shown on", "Decision", "Result", "Figures", "Reason", "Next step", "Value at the time"],
    rows: source.decisions.flatMap(({ propertyId, entries }) =>
      entries.map((entry) => [
        propertyId, propertyName(propertyId), entry.shown_at, DECISION_NAMES[entry.scenario_type], entry.card_verdict_line, entry.card_number_line, entry.card_reason_text, entry.card_next_step, entry.home_value_at_time,
      ])),
  };
}

function teamTable({ source, teamName }: Library): Table {
  return {
    name: "team.csv",
    headers: ["Name", "Email", "Role", "Joined", "Team", "Manager"],
    rows: (source.agency?.team ?? []).map((person) => [person.name, person.email, person.role === "owner" ? "Owner" : "Agent", person.joined_at, teamName(person.id), person.is_manager]),
  };
}

const dollars = (cents: number | null): CsvValue => (cents === null ? null : cents / 100);

/** One row for each agent on a deal. The deal's own amounts are on its first row only, so a column adds up. */
function profitDealTable({ source, team }: Library): Table {
  const results = source.profit === null ? [] : profitBook(source.profit, team).results;
  return {
    name: "agent-profit-deals.csv",
    headers: [
      "Deal ID", "Address", "Closed on", "Sale price", "Commission received", "Referral fee", "Franchise fee", "Other deal costs", "Split taken from", "Agent", "Part of the deal %", "Split for this deal %",
      "Pay entered", "Agent pay", "Agency keeps", "Missing", "Note", "About these figures",
    ],
    rows: results.flatMap(({ deal, figures, missing }) => deal.agents.map((agent, index) => {
      const own = <T,>(value: T): T | null => (index === 0 ? value : null);
      const part = figures?.parts[index];
      return [
        deal.id, deal.address, deal.closedOn, own(dollars(deal.salePrice)), own(dollars(deal.commission)), own(dollars(deal.referralFee)), own(dollars(deal.franchiseFee)), own(dollars(deal.otherCosts)),
        deal.splitBase && SPLIT_BASES[deal.splitBase], agent.name, agent.share, agent.split, dollars(agent.pay), dollars(part?.pay ?? null), dollars(part?.keeps ?? null), own(missing.join("; ")), own(deal.note), ESTIMATE_NOTE,
      ];
    })),
  };
}

function profitTermsTable({ source }: Library): Table {
  return {
    name: "agent-splits.csv",
    headers: ["Agent", "From", "Split %", "Taken from", "Annual cap", "Cap year starts (month-day)", "Counted toward the cap already"],
    rows: (source.profit?.terms ?? []).map(({ agent, startsOn, split, splitBase, cap, capYearStarts, capUsed }) => [agent.name, startsOn, split, splitBase && SPLIT_BASES[splitBase], dollars(cap), capYearStarts, dollars(capUsed)]),
  };
}

function profitCostTable({ source }: Library): Table {
  return {
    name: "agent-costs.csv",
    headers: ["Agent", "For", "Amount", "Every month", "Day or first day", "Last day", "Note"],
    rows: (source.profit?.costs ?? []).map(({ agent, kind, amount, isMonthly, startsOn, endsOn, note }) => [agent.name, COST_KINDS[kind], dollars(amount), isMonthly, startsOn, endsOn, note]),
  };
}

const TABLES = [clientTable, dealTable, leadTable, listingTable, priceTable, activityTable, updateTable, valuationTable, comparableTable, marketTable, opportunityTable, areaTable, taskTable, propertyTable, decisionTable, teamTable, profitDealTable, profitTermsTable, profitCostTable] as const;

/** The tables that a page offers by itself, by what the page shows. */
const PAGE_TABLES = { clients: clientTable, leads: leadTable, listings: listingTable, valuations: valuationTable, opportunities: opportunityTable } as const;
export type PageTable = keyof typeof PAGE_TABLES;

const fileOf = ({ name, headers, rows }: Table): TextFile => ({ name, text: toCsv(headers, rows) });

/** One page's table, the same file as in the full export. Null when there is nothing in it. */
export function pageFile(source: ExportSource, page: PageTable, current: readonly DecidedOpportunity[] = []): TextFile | null {
  const table = PAGE_TABLES[page](libraryOf(source, current));
  return table.rows.length === 0 ? null : fileOf(table);
}

/** The complete file first, then a table for each kind there is anything of. `current` is what Opportunities lists now. */
export function exportFiles(source: ExportSource, current: readonly DecidedOpportunity[] = []): TextFile[] {
  const library = libraryOf(source, current);
  const tables = TABLES.map((tableOf) => tableOf(library)).filter((table) => table.rows.length > 0);
  return [{ name: COMPLETE_FILE, text: JSON.stringify(source, null, 2) }, ...tables.map(fileOf)];
}
