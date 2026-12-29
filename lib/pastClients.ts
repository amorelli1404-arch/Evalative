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
import { clientOfProperty, type Client } from "./clients";
import { localDay } from "./followUps";
import { isOpenListing, type Listing } from "./listings";
import { areaKey, areasOf, areasOfProperty, daysBefore, importsOf, mayBeHome, monthsBefore, type MarketImport, type MarketRecord, type PropertyAddress } from "./marketRecords";
import { homeOfDeal, type PastDeal } from "./pastDeals";
import type { PropertyRecord } from "./propertyRecords";
import { isSameHome } from "./sameHome";
import { formatAsOf } from "./sourceMeta";
import { valueRange } from "./valuationRange";
import type { Valuation } from "./valuations";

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

/** A home of a past client: a saved property, one from a past deal, or both. */
interface PastHome extends PropertyAddress {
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
const isPastClient = (client: Client, listings: readonly Listing[]): boolean =>
  client.stage === "closed" || listings.some((listing) => listing.clientId === client.id && !isOpenListing(listing));

function savedHomes(client: Client, { clients, listings, recordOf }: PastClientInput): PropertyRecord[] {
  return client.propertyIds.flatMap((id) => {
    const property = recordOf(id);
    return property !== null && clientOfProperty(clients, id)?.id === client.id && !listings.some(({ propertyId }) => propertyId === id) ? [property] : [];
  });
}

const isForAnother = ({ clientId }: Pick<Valuation, "clientId">, client: Client): boolean => clientId !== null && clientId !== client.id;

/** The home left the client's hands after they bought it, or the agency is working on it. */
function isGone(home: PastHome, deal: PastDeal, client: Client, input: PastClientInput): boolean {
  const { clients, listings, valuations, marketRecords, recordOf } = input;
  const soldAfter = daysBefore(deal.closedOn, -SAME_SALE_DAYS);
  const isListed = listings.some((listing) => {
    const property = recordOf(listing.propertyId);
    if (property === null || !isSameHome(property, home)) return false;
    return isOpenListing(listing) || listing.clientId === client.id || (listing.closesOn !== null && listing.closesOn > soldAfter);
  });
  const isBoughtSince = clients.some((other) => (other.pastDeals ?? []).some((later) => later.closedOn > soldAfter && other.id !== client.id && isSameHome(homeOfDeal(later), home)));
  // The agency is working on it with somebody else, who has it now.
  const isWithAnother = clients.some((other) => other.id !== client.id && other.stage !== "closed" && savedHomes(other, input).some((saved) => isSameHome(saved, home)))
    || valuations.some((valuation) => isForAnother(valuation, client) && dayOf(valuation.addedAt) > soldAfter && isAbout(valuation, home));
  return isListed || isBoughtSince || isWithAnother || marketRecords.some((sale) => sale.kind === "sold" && (sale.soldOn ?? "") > soldAfter && mayBeHome(home, sale));
}

function homesOf(client: Client, input: PastClientInput): PastHome[] {
  const saved = savedHomes(client, input);
  // Bought twice over the years: the last purchase is the one that counts.
  const deals = [...(client.pastDeals ?? [])].sort((a, b) => b.closedOn.localeCompare(a.closedOn));
  const lastDeals = deals.filter((deal, index) => !deals.slice(0, index).some((later) => isSameHome(homeOfDeal(later), homeOfDeal(deal))));
  const fromDeals = lastDeals.map((deal): PastHome => {
    const property = saved.find((home) => isSameHome(home, homeOfDeal(deal))) ?? null;
    const { title, locality } = homeOfDeal(deal);
    return { title: property?.title ?? title, locality: property?.locality || locality, property, deal };
  });
  const oldest = monthsBefore(input.today, RECENT_MONTHS);
  // Without a closing date, its own recent sale can be to this client or by them: nothing tells which.
  const others = saved
    .filter((property) => !fromDeals.some((home) => home.property?.id === property.id))
    .filter((property) => !input.marketRecords.some((sale) => sale.kind === "sold" && (sale.soldOn ?? "") >= oldest && mayBeHome(property, sale)))
    .filter((property) => !input.clients.some((other) => other.id !== client.id && (other.pastDeals ?? []).some((deal) => isSameHome(homeOfDeal(deal), property))))
    .map((property): PastHome => ({ title: property.title, locality: property.locality, property, deal: null }));
  return [...fromDeals.filter((home) => home.deal !== null && !isGone(home, home.deal, client, input)), ...others];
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
    const from = daysBefore(day, DAYS_BEFORE_ANNIVERSARY);
    const years = year - bought;
    if (years < 1 || today < from || today > daysBefore(day, -DAYS_AFTER_ANNIVERSARY)) return [];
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
  sales: MarketRecord[];
}

const lastSaleOf = (sales: readonly MarketRecord[]): string => latest(sales.map(({ soldOn }) => soldOn ?? ""));

/**
 * What the newest file with recent sales around a property has there. They are counted from the day of the import, so the
 * number is the same tomorrow. The file can be a year old and its sales a year older, so the last one has to be recent today.
 */
function nearbySales(property: PropertyAddress, sold: readonly MarketRecord[], files: readonly MarketImport[], today: string): NearbySales | null {
  const areas = areasOfProperty(property, areasOf(sold));
  const found = files.filter(({ importedOn }) => importedOn >= monthsBefore(today, RECENT_MONTHS)).flatMap((file) => areas.map((area): NearbySales => {
    const oldest = monthsBefore(file.importedOn, RECENT_MONTHS);
    return { file, area, sales: sold.filter((sale) => sale.importId === file.importId && areaKey(sale.area) === areaKey(area) && (sale.soldOn ?? "") >= oldest) };
  }));
  return found.find(({ sales }) => sales.length > 0 && lastSaleOf(sales) >= monthsBefore(today, RECENT_MONTHS)) ?? null;
}

const isAbout = (valuation: Valuation, { property, title, locality }: PastHome): boolean =>
  property !== null && valuation.propertyId !== null ? valuation.propertyId === property.id : isSameHome({ title: valuation.property.address, locality: valuation.property.locality }, { title, locality });

function nearby(home: PastHome, { marketRecords, valuations, today }: PastClientInput): ReminderReason[] {
  // What they paid is newer than most of the sales.
  if (home.deal !== null && home.deal.closedOn >= monthsBefore(today, RECENT_MONTHS)) return [];
  // Sales from before they bought say nothing new about their home.
  const boughtOn = home.deal?.closedOn ?? "";
  const sold = marketRecords.filter((sale) => sale.kind === "sold" && (sale.soldOn ?? "") > boughtOn && !mayBeHome(home, sale));
  const near = nearbySales(home, sold, importsOf(marketRecords.filter(({ kind }) => kind === "sold")), today);
  if (near === null) return [];
  const { file, area, sales } = near;
  if (valuations.some((valuation) => isAbout(valuation, home) && dayOf(valuation.updatedAt) >= file.importedOn)) return [];
  return [{
    kind: "nearby", home: home.title, since: file.importedOn, asOf: file.importedOn, source: file.source, key: `${areaKey(area)}|${file.importId}`,
    evidence: `${sales.length} ${sales.length === 1 ? "home" : "homes"} sold in ${area}, the last on ${dayText(lastSaleOf(sales))}.`,
  }];
}

/** The valuation the agent approved last, else a looked-up value that changed. */
function updatedValue(home: PastHome, client: Client, { valuations, today }: PastClientInput): ReminderReason[] {
  const oldest = daysBefore(today, NEW_VALUE_DAYS);
  const approved = valuations
    .flatMap((valuation) => (valuation.approval !== null && valuation.approvedOn !== null && !isForAnother(valuation.approval.content, client) && isAbout(valuation, home) ? [{ on: valuation.approvedOn, id: valuation.id, range: valueRange(valuation.approval.content) }] : []))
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

function reminderFor(client: Client, input: PastClientInput): Opportunity[] {
  const homes = homesOf(client, input).filter((home) => !input.isWithBroker(home));
  const handledOn = client.contactedOn ?? "";
  const reasons = homes
    .flatMap((home) => [...anniversary(home, input.today), ...nearby(home, input), ...updatedValue(home, client, input)])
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
    reminder: { clientId: client.id, clientName: client.name, email: client.email, phone: client.phone, reasons, quietSince: daysBefore(input.today, input.contactEveryDays) },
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
  const past = input.clients.filter((client) => canBeContacted(client) && isPastClient(client, input.listings));
  const due = past.filter((client) => !isResting(client, input));
  return {
    items: due.flatMap((client) => reminderFor(client, input)),
    withBroker: due.flatMap((client) => homesOf(client, input).filter(input.isWithBroker).map(({ title }) => title)),
    restingCount: past.length - due.length,
  };
}
