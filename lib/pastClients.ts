/**
 * lib/pastClients.ts
 *
 * Who among the agency's past clients to get in touch with, and why now:
 *
 *   anniversary  the day they bought their home comes round
 *   nearby       homes near theirs sold, by the newest file with sales there
 *   value        there is an updated estimate of what their home is worth
 *
 * A client gets one reminder with every reason in it, and after they were
 * contacted none for the number of days the agency set. Nobody who asked not
 * to be contacted is ever in the list. A home is left out when an imported
 * file has it with a broker, when it sold since, or when the agency has it in
 * its own pipeline.
 *
 * No reason says that somebody wants to sell, and nothing is sent from here.
 */

import type { Opportunity, OpportunityTarget } from "./agencyOpportunities";
import { formatChartValue } from "./chartScale";
import type { Client } from "./clients";
import { localDay } from "./followUps";
import { groupBy } from "./groupBy";
import { isEndedUnsold, isOpenListing, isSoldListing, type Listing } from "./listings";
import { areaFinder, areaKey, areasOf, daysBefore, importsOf, mayBeHome, monthsBefore, type MarketImport, type MarketRecord, type PropertyAddress } from "./marketRecords";
import { homeOfDeal, type PastDeal } from "./pastDeals";
import type { PropertyRecord } from "./propertyRecords";
import { isSameHome } from "./sameHome";
import { formatAsOf } from "./sourceMeta";
import { valueRange } from "./valuationRange";
import { addressKey, type Valuation } from "./valuations";

/** Sales from longer ago say little about now. */
export const RECENT_MONTHS = 12;
/** An anniversary is a reason from a week before it to a month after. */
const DAYS_BEFORE_ANNIVERSARY = 7;
const DAYS_AFTER_ANNIVERSARY = 30;
/** An estimate from longer ago is no news. */
const NEW_VALUE_DAYS = 90;
/** A looked-up value moves a little all the time. */
export const MIN_VALUE_CHANGE_PERCENT = 1;
/** Their own purchase can be in a file, on the seller's listing or on another deal under a slightly later day. */
const SAME_SALE_DAYS = 45;

export const REASON_LABELS = { anniversary: "Purchase anniversary", nearby: "Sales nearby", value: "Updated value" } as const;
export type ReasonKind = keyof typeof REASON_LABELS;

export interface ReminderReason {
  kind: ReasonKind;
  /** The home it is about. */
  home: string;
  evidence: string;
  source: string;
  /** The day the evidence is from. */
  asOf: string;
  /** The day it became a reason. */
  since: string;
  /** Tells this evidence from the next. */
  key: string;
  /** The approved valuation it quotes. */
  valuationId?: string;
  /** For an anniversary: how many years, and whether the day is still to come. */
  years?: number;
  isAhead?: boolean;
}

export interface Reminder {
  clientId: string;
  clientName: string;
  email: string;
  phone: string;
  reasons: ReminderReason[];
  /** A dismissal after this day still counts, whatever has changed since. */
  quietSince: string;
}

export interface PastClientInput {
  listings: readonly Listing[];
  clients: readonly Client[];
  valuations: readonly Valuation[];
  marketRecords: readonly MarketRecord[];
  recordOf: (propertyId: string | null) => PropertyRecord | null;
  contactEveryDays: number;
  today: string;
  /** An imported file has this home with a broker. */
  isWithBroker: (property: PropertyAddress | null) => boolean;
}

/**
 * The input with its records by home, since every past client is held against
 * all of them. "At" is by street address as addresses are compared, so whatever
 * can be the same home (isSameHome, mayBeHome) is under the same one.
 */
interface Library extends PastClientInput {
  /** Clients with a listing that closed. */
  sellers: ReadonlySet<string | null>;
  listedIds: ReadonlySet<string>;
  /** The first client each saved property is filed under. */
  holders: ReadonlyMap<string, readonly Client[]>;
  listingsAt: ReadonlyMap<string, readonly Listing[]>;
  dealsAt: ReadonlyMap<string, readonly { client: Client; deal: PastDeal }[]>;
  /** The saved homes of clients the agency is working with now. */
  openHomesAt: ReadonlyMap<string, readonly { client: Client; home: PropertyRecord }[]>;
  soldAt: ReadonlyMap<string, readonly MarketRecord[]>;
  /** Each valuation with its place in the list, under its property and its address. */
  valuationsAbout: ReadonlyMap<string, readonly { valuation: Valuation; place: number }[]>;
  salesAround: (home: PastHome, boughtOn: string) => NearbySales | null;
}

const PROPERTY = "property:";
const ADDRESS = "address:";

function libraryOf(input: PastClientInput): Library {
  const { clients, listings, valuations, marketRecords, recordOf } = input;
  const holders = groupBy(clients, ({ propertyIds }) => propertyIds);
  // A listing that ended without a sale leaves the home, and its owner, where they were.
  const listedIds = new Set(listings.filter((listing) => !isEndedUnsold(listing)).map(({ propertyId }) => propertyId));
  const sold = marketRecords.filter(({ kind }) => kind === "sold");
  const soldAt = groupBy(sold, ({ address }) => [addressKey(address)]);
  const open = clients.filter(({ stage }) => stage !== "closed");
  return {
    ...input, holders, listedIds, soldAt,
    sellers: new Set(listings.filter(isSoldListing).map(({ clientId }) => clientId)),
    listingsAt: groupBy(listings, ({ propertyId }) => { const property = recordOf(propertyId); return property === null ? [] : [addressKey(property.title)]; }),
    dealsAt: groupBy(clients.flatMap((client) => (client.pastDeals ?? []).map((deal) => ({ client, deal }))), ({ deal }) => [addressKey(homeOfDeal(deal).title)]),
    openHomesAt: groupBy(open.flatMap((client) => savedHomes(client, { holders, listedIds, recordOf }).map((home) => ({ client, home }))), ({ home }) => [addressKey(home.title)]),
    valuationsAbout: groupBy(valuations.map((valuation, place) => ({ valuation, place })), ({ valuation: { propertyId, property } }) => [...(propertyId === null ? [] : [PROPERTY + propertyId]), ADDRESS + addressKey(property.address)]),
    salesAround: salesFinder(sold, soldAt, input.today),
  };
}

/** A home of a past client: a saved property, one from a past deal, or both. */
interface PastHome extends PropertyAddress {
  /** The title as addresses are compared. */
  address: string;
  property: PropertyRecord | null;
  deal: PastDeal | null;
}

const dayText = (day: string): string => formatAsOf(day) ?? day;
const money = (value: number): string => formatChartValue(value, "currency");
const dayOf = (time: string): string => localDay(new Date(time));
const latest = (days: readonly string[]): string => [...days].sort()[days.length - 1] ?? "";

// ---------------------------------------------------------------------------
// Their homes
// ---------------------------------------------------------------------------

/** Finished with: marked closed, or their listing closed. */
const isPastClient = (client: Client, { sellers }: Library): boolean => client.stage === "closed" || sellers.has(client.id);

function savedHomes(client: Client, { holders, listedIds, recordOf }: Pick<Library, "holders" | "listedIds" | "recordOf">): PropertyRecord[] {
  return client.propertyIds.flatMap((id) => {
    const property = recordOf(id);
    return property !== null && holders.get(id)?.[0].id === client.id && !listedIds.has(id) ? [property] : [];
  });
}

const isForAnother = ({ clientId }: Pick<Valuation, "clientId">, client: Client): boolean => clientId !== null && clientId !== client.id;

/** The home left the client's hands after they bought it, or the agency is working on it. */
function isGone(home: PastHome, deal: PastDeal, client: Client, library: Library): boolean {
  const { listingsAt, dealsAt, openHomesAt, soldAt, recordOf } = library;
  const soldAfter = daysBefore(deal.closedOn, -SAME_SALE_DAYS);
  const { address } = home;
  const isListed = (listingsAt.get(address) ?? []).some((listing) => {
    const property = recordOf(listing.propertyId);
    if (property === null || isEndedUnsold(listing) || !isSameHome(property, home)) return false;
    return isOpenListing(listing) || listing.clientId === client.id || (listing.closesOn !== null && listing.closesOn > soldAfter);
  });
  const isBoughtSince = (dealsAt.get(address) ?? []).some(({ client: other, deal: later }) => later.closedOn > soldAfter && other.id !== client.id && isSameHome(homeOfDeal(later), home));
  // The agency is working on it with somebody else, who has it now.
  const isWithAnother = (openHomesAt.get(address) ?? []).some(({ client: other, home: saved }) => other.id !== client.id && isSameHome(saved, home))
    || valuationsOf(home, library).some((valuation) => isForAnother(valuation, client) && dayOf(valuation.addedAt) > soldAfter);
  return isListed || isBoughtSince || isWithAnother || (soldAt.get(address) ?? []).some((sale) => (sale.soldOn ?? "") > soldAfter && mayBeHome(home, sale));
}

function homesOf(client: Client, library: Library): PastHome[] {
  const saved = savedHomes(client, library);
  // Bought twice over the years: the last purchase is the one that counts.
  const deals = [...(client.pastDeals ?? [])].sort((a, b) => b.closedOn.localeCompare(a.closedOn));
  const lastDeals = deals.filter((deal, index) => !deals.slice(0, index).some((later) => isSameHome(homeOfDeal(later), homeOfDeal(deal))));
  const fromDeals = lastDeals.map((deal): PastHome => {
    const property = saved.find((home) => isSameHome(home, homeOfDeal(deal))) ?? null;
    const { title, locality } = homeOfDeal(deal);
    return { address: addressKey(property?.title ?? title), title: property?.title ?? title, locality: property?.locality || locality, property, deal };
  });
  const oldest = monthsBefore(library.today, RECENT_MONTHS);
  // Without a closing date, its own recent sale can be to this client or by them: nothing tells which.
  const others = saved
    .filter((property) => !fromDeals.some((home) => home.property?.id === property.id))
    .filter((property) => !(library.soldAt.get(addressKey(property.title)) ?? []).some((sale) => (sale.soldOn ?? "") >= oldest && mayBeHome(property, sale)))
    .filter((property) => !(library.dealsAt.get(addressKey(property.title)) ?? []).some(({ client: other, deal }) => other.id !== client.id && isSameHome(homeOfDeal(deal), property)))
    .map((property): PastHome => ({ address: addressKey(property.title), title: property.title, locality: property.locality, property, deal: null }));
  return [...fromDeals.filter((home) => home.deal !== null && !isGone(home, home.deal, client, library)), ...others];
}

// ---------------------------------------------------------------------------
// The reasons
// ---------------------------------------------------------------------------

/** The same day in another year; February 29 falls on the 28th where there is none. */
function sameDayIn(year: number, day: string): string {
  const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  return `${year}-${day.slice(5) === "02-29" && !isLeap ? "02-28" : day.slice(5)}`;
}

function anniversary({ title, deal }: PastHome, today: string): ReminderReason[] {
  if (deal === null) return [];
  const thisYear = Number(today.slice(0, 4));
  const bought = Number(deal.closedOn.slice(0, 4));
  // Around New Year the nearest one can be last year's or next year's.
  return [thisYear - 1, thisYear, thisYear + 1].flatMap((year): ReminderReason[] => {
    const day = sameDayIn(year, deal.closedOn);
    const years = year - bought;
    if (years < 1) return [];
    const from = daysBefore(day, DAYS_BEFORE_ANNIVERSARY);
    if (today < from || today > daysBefore(day, -DAYS_AFTER_ANNIVERSARY)) return [];
    const isAhead = today < day;
    return [{
      kind: "anniversary", home: title, years, isAhead, since: from, asOf: deal.closedOn, key: `a:${deal.closedOn}:${years}`,
      evidence: `Bought on ${dayText(deal.closedOn)}. ${years} ${years === 1 ? "year" : "years"} ${isAhead ? "on" : "since"} ${dayText(day)}.`,
      source: "Your past deals",
    }];
  });
}

interface NearbySales {
  file: MarketImport;
  area: string;
  count: number;
  lastSoldOn: string;
}

const soldDay = ({ soldOn }: MarketRecord): string => soldOn ?? "";
/** How many there are, with the days of the first and the last. */
const spanOf = (sales: readonly MarketRecord[]): { count: number; first: string; last: string } => sales.map(soldDay).reduce(
  ({ count, first, last }, day) => ({ count: count + 1, first: count === 0 || day < first ? day : first, last: day > last ? day : last }), { count: 0, first: "", last: "" });

/**
 * What the newest file with recent sales around a property has there, of the homes that sold after it was bought. They are
 * counted from the day of the import, so the number is the same tomorrow. The file can be a year old and its sales a year
 * older, so the last one has to be recent today.
 */
function salesFinder(sold: readonly MarketRecord[], soldAt: Library["soldAt"], today: string): Library["salesAround"] {
  const recent = monthsBefore(today, RECENT_MONTHS);
  const files = importsOf(sold).filter(({ importedOn }) => importedOn >= recent).map((file) => ({ file, oldest: monthsBefore(file.importedOn, RECENT_MONTHS) }));
  const byArea = groupBy(sold, ({ area }) => [areaKey(area)]);
  const oldestIn = new Map(files.map(({ file, oldest }) => [file.importId, oldest]));
  const byFile = groupBy(sold.filter((sale) => soldDay(sale) >= (oldestIn.get(sale.importId) ?? today)), ({ area, importId }) => [`${importId}|${areaKey(area)}`]);
  const spans = new Map(Array.from(byFile, ([key, sales]) => [key, spanOf(sales)]));
  const orders = new Map<string, ReturnType<typeof areaFinder>>();
  const orderOf = (firsts: readonly MarketRecord[]): ReturnType<typeof areaFinder> => {
    const names = firsts.map(({ area }) => area).join("\n");
    const known = orders.get(names) ?? areaFinder(areasOf(firsts));
    orders.set(names, known);
    return known;
  };
  // However each area is written: the same letters can be a town with its state in one record and not in another.
  const areasAround = areaFinder(Array.from(new Set(sold.map(({ area }) => area))));
  return (home, boughtOn) => {
    const own = new Set((soldAt.get(home.address) ?? []).filter((sale) => mayBeHome(home, sale)));
    const isCounted = (sale: MarketRecord): boolean => soldDay(sale) > boughtOn && !own.has(sale);
    const keys = Array.from(new Set(areasAround(home).map(areaKey)));
    // An area is called what the first sale that counts calls it.
    const firsts = keys.flatMap((key) => (byArea.get(key) ?? []).find(isCounted) ?? []);
    const areas = orderOf(firsts)(home);
    for (const { file } of files) {
      for (const area of areas) {
        const key = `${file.importId}|${areaKey(area)}`;
        const all = spans.get(key);
        // Mostly they all count, and then they are added up once for everybody around.
        const span = all === undefined || (own.size === 0 && all.first > boughtOn) ? all : spanOf((byFile.get(key) ?? []).filter(isCounted));
        if (span !== undefined && span.count > 0 && span.last >= recent) return { file, area, count: span.count, lastSoldOn: span.last };
      }
    }
    return null;
  };
}

const isAbout = (valuation: Valuation, { property, title, locality }: PastHome): boolean =>
  property !== null && valuation.propertyId !== null ? valuation.propertyId === property.id : isSameHome({ title: valuation.property.address, locality: valuation.property.locality }, { title, locality });

/** The valuations of a home, in the order of the list. */
function valuationsOf(home: PastHome, { valuationsAbout }: Library): Valuation[] {
  const ofProperty = home.property === null ? [] : valuationsAbout.get(PROPERTY + home.property.id) ?? [];
  const atAddress = valuationsAbout.get(ADDRESS + home.address) ?? [];
  return Array.from(new Set([...ofProperty, ...atAddress])).filter(({ valuation }) => isAbout(valuation, home)).sort((a, b) => a.place - b.place).map(({ valuation }) => valuation);
}

function nearby(home: PastHome, library: Library): ReminderReason[] {
  // What they paid is newer than most of the sales.
  if (home.deal !== null && home.deal.closedOn >= monthsBefore(library.today, RECENT_MONTHS)) return [];
  // Sales from before they bought say nothing new about their home.
  const near = library.salesAround(home, home.deal?.closedOn ?? "");
  if (near === null) return [];
  const { file, area, count, lastSoldOn } = near;
  if (valuationsOf(home, library).some((valuation) => dayOf(valuation.updatedAt) >= file.importedOn)) return [];
  return [{
    kind: "nearby", home: home.title, since: file.importedOn, asOf: file.importedOn, source: file.source, key: `${areaKey(area)}|${file.importId}`,
    evidence: `${count} ${count === 1 ? "home" : "homes"} sold in ${area}, the last on ${dayText(lastSoldOn)}.`,
  }];
}

/** The valuation the agent approved last, else a looked-up value that changed. */
function updatedValue(home: PastHome, client: Client, library: Library): ReminderReason[] {
  const oldest = daysBefore(library.today, NEW_VALUE_DAYS);
  const approved = valuationsOf(home, library)
    .flatMap((valuation) => (valuation.approval !== null && valuation.approvedOn !== null && !isForAnother(valuation.approval.content, client) ? [{ on: valuation.approvedOn, id: valuation.id, range: valueRange(valuation.approval.content) }] : []))
    .sort((a, b) => b.on.localeCompare(a.on))[0];
  if (approved !== undefined && approved.on >= oldest && approved.range.status === "ok" && (home.deal === null || approved.on > home.deal.closedOn)) {
    const { low, high, count } = approved.range.range;
    return [{
      kind: "value", home: home.title, since: approved.on, asOf: approved.on, source: "Your valuation", key: `v:${approved.id}:${approved.on}`, valuationId: approved.id,
      evidence: `You approved a valuation: ${money(low)} to ${money(high)}, from ${count} sales.`,
    }];
  }
  const { value = null, movement = null } = home.property ?? {};
  if (value === null || movement === null || !movement.changedAt || Math.abs(movement.changePercent) < MIN_VALUE_CHANGE_PERCENT) return [];
  const on = dayOf(movement.changedAt);
  if (on < oldest || (home.deal !== null && on <= home.deal.closedOn)) return [];
  return [{
    kind: "value", home: home.title, since: on, asOf: on, source: "Your property lookup", key: `v:${on}`,
    evidence: `Estimated value ${money(value)}, ${Math.abs(movement.changePercent).toFixed(1)}% ${movement.changePercent > 0 ? "more" : "less"} than ${movement.since === null ? "before" : `on ${dayText(dayOf(movement.since))}`}.`,
  }];
}

// ---------------------------------------------------------------------------
// The reminders
// ---------------------------------------------------------------------------

/** Keys can hold any character a file has. */
export const joinKeys = (keys: readonly string[]): string => Array.from(new Set(keys)).map(encodeURIComponent).join(";");
/** Every part of this evidence was there when it was dismissed. One reason fewer is nothing new. */
export const isKnownEvidence = (key: string, dismissedKey: string): boolean => {
  const known = new Set(dismissedKey.split(";"));
  return key.split(";").every((part) => known.has(part));
};

export const reminderId = (clientId: string): string => `past:${clientId}`;

const ORDER = Object.keys(REASON_LABELS) as ReasonKind[];

function nextStepFor({ email, phone }: Client): string {
  if (email !== "") return "Look over the draft message, change what you like and send it yourself.";
  return phone !== "" ? "Call your client. There is no email address on file." : "Add a phone number or email address for your client first.";
}

function targetOf(client: Client, homes: readonly PastHome[], reasons: readonly ReminderReason[]): OpportunityTarget {
  const quoted = reasons.find(({ valuationId }) => valuationId !== undefined)?.valuationId;
  if (quoted !== undefined) return { kind: "valuation", id: quoted };
  const home = homes.find(({ title }) => title === reasons[0].home);
  return home?.property ? { kind: "newValuation", propertyId: home.property.id, clientId: client.id } : { kind: "client", id: client.id };
}

/** "Purchase anniversary, sales nearby and updated value" */
function inWords(labels: readonly string[]): string {
  const words = labels.map((label, index) => (index === 0 ? label : label.toLowerCase()));
  return words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
}

function reminderFor(client: Client, homes: readonly PastHome[], library: Library): Opportunity[] {
  const handledOn = client.contactedOn ?? "";
  const reasons = homes
    .flatMap((home) => [...anniversary(home, library.today), ...nearby(home, library), ...updatedValue(home, client, library)])
    // What was there when they were last contacted is no reason to contact them again.
    .filter(({ since }) => since > handledOn)
    .sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
  if (reasons.length === 0) return [];
  const labels = Array.from(new Set(reasons.map(({ kind }) => REASON_LABELS[kind])));
  return [{
    id: reminderId(client.id), kind: "past", property: Array.from(new Set(reasons.map(({ home }) => home))).join("; "), client: client.name,
    reason: `${inWords(labels)}.`,
    evidence: reasons.map(({ evidence }) => evidence).join(" "),
    source: Array.from(new Set(reasons.map(({ source }) => source))).filter(Boolean).join(", "), asOf: latest(reasons.map(({ asOf }) => asOf)),
    nextStep: nextStepFor(client),
    target: targetOf(client, homes, reasons),
    since: [...reasons.map(({ since }) => since)].sort()[0],
    evidenceKey: joinKeys(reasons.map(({ key }) => key)),
    reminder: { clientId: client.id, clientName: client.name, email: client.email, phone: client.phone, reasons, quietSince: daysBefore(library.today, library.contactEveryDays) },
  }];
}

const canBeContacted = ({ doNotContact }: Client): boolean => doNotContact !== true;
/** Contacted less than the set number of days ago. */
const isResting = ({ contactedOn }: Client, { today, contactEveryDays }: PastClientInput): boolean => contactedOn !== undefined && contactedOn > daysBefore(today, contactEveryDays);

export interface PastClientList {
  items: Opportunity[];
  /** Their homes that an imported file has with a broker. */
  withBroker: string[];
  /** How many were contacted too recently to be shown. */
  restingCount: number;
}

export function pastClientReminders(input: PastClientInput): PastClientList {
  const library = libraryOf(input);
  const past = input.clients.filter((client) => canBeContacted(client) && isPastClient(client, library));
  const due = past.filter((client) => !isResting(client, input)).map((client) => {
    const homes = homesOf(client, library).map((home) => ({ home, isListed: input.isWithBroker(home) }));
    return { client, free: homes.filter(({ isListed }) => !isListed).map(({ home }) => home), listed: homes.filter(({ isListed }) => isListed).map(({ home }) => home) };
  });
  return {
    items: due.flatMap(({ client, free }) => reminderFor(client, free, library)),
    withBroker: due.flatMap(({ listed }) => listed.map(({ title }) => title)),
    restingCount: past.length - due.length,
  };
}
