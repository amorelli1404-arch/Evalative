/**
 * lib/buyerMatch.ts
 *
 * Which clients look for a home like this listing, and which listings fit what
 * a client looks for. Each wish is met, not met or not known, with what was
 * asked for beside what the home has. Nothing is scored, and nobody is matched
 * by anything but price, area, size, rooms and type of home.
 */

import { appointmentHome, appointmentWork, type HomeRecord } from "./appointmentPrep";
import type { BuyerWishes } from "./buyerWishes";
import type { Client } from "./clients";
import type { Listing } from "./listings";
import { areasOfProperty, isOutsideArea } from "./marketRecords";
import { readPropertyType } from "./propertyTypes";
import type { HomeSubject } from "./similarHomes";
import type { Valuation } from "./valuations";

export type WishState = "met" | "notMet" | "unknown";

export interface WishCheck {
  key: "price" | "area" | "bedrooms" | "bathrooms" | "size" | "type";
  label: string;
  /** What the client asked for, in words. */
  wanted: string;
  /** What the home has, in words. */
  home: string;
  state: WishState;
}

export interface ListedHome extends HomeSubject {
  listPrice: number | null;
}

const NOT_KNOWN = "not known";
const dollars = (value: number): string => `$${value.toLocaleString("en-US")}`;
const count = (value: number): string => value.toLocaleString("en-US");
const size = (value: number): string => `${count(value)} sq ft`;

function priceText({ minPrice, maxPrice }: BuyerWishes): string {
  if (minPrice !== null && maxPrice !== null) return `${dollars(minPrice)} to ${dollars(maxPrice)}`;
  return maxPrice !== null ? `up to ${dollars(maxPrice)}` : `from ${dollars(minPrice ?? 0)}`;
}

function checkPrice(wishes: BuyerWishes, { listPrice }: ListedHome): WishCheck[] {
  const { minPrice, maxPrice } = wishes;
  if (minPrice === null && maxPrice === null) return [];
  const isMet = listPrice !== null && listPrice >= (minPrice ?? 0) && listPrice <= (maxPrice ?? Number.POSITIVE_INFINITY);
  return [{ key: "price", label: "Price", wanted: priceText(wishes), home: listPrice === null ? "no list price set" : dollars(listPrice), state: listPrice === null ? "unknown" : isMet ? "met" : "notMet" }];
}

/** Only the areas the client named. Where one side has a ZIP code and the other only a town, or a name may be a neighborhood, it stays not known. */
function checkArea({ areas }: BuyerWishes, home: ListedHome): WishCheck[] {
  if (areas.length === 0) return [];
  const isElsewhere = areas.every((area) => isOutsideArea(home, area));
  return [{ key: "area", label: "Area", wanted: areas.join(" or "), home: home.locality || NOT_KNOWN, state: areasOfProperty(home, areas).length > 0 ? "met" : isElsewhere ? "notMet" : "unknown" }];
}

function checkLeast(key: "bedrooms" | "bathrooms" | "size", label: string, least: number | null, value: number | null, format: (value: number) => string): WishCheck[] {
  if (least === null) return [];
  return [{ key, label, wanted: `at least ${format(least)}`, home: value === null ? NOT_KNOWN : format(value), state: value === null ? "unknown" : value >= least ? "met" : "notMet" }];
}

function checkType({ propertyTypes }: BuyerWishes, home: ListedHome): WishCheck[] {
  if (propertyTypes.length === 0) return [];
  const type = readPropertyType(home.propertyType);
  return [{ key: "type", label: "Property type", wanted: propertyTypes.join(" or "), home: type ?? NOT_KNOWN, state: type === null ? "unknown" : propertyTypes.includes(type) ? "met" : "notMet" }];
}

/** Every wish that was noted, against one home. */
export const checkWishes = (wishes: BuyerWishes, home: ListedHome): WishCheck[] => [
  ...checkPrice(wishes, home),
  ...checkArea(wishes, home),
  ...checkLeast("bedrooms", "Bedrooms", wishes.minBedrooms, home.bedrooms, count),
  ...checkLeast("bathrooms", "Bathrooms", wishes.minBathrooms, home.bathrooms, count),
  ...checkLeast("size", "Size", wishes.minSqft, home.sqft, size),
  ...checkType(wishes, home),
];

const NO_HOME: ListedHome = { title: "", locality: "", sqft: null, bedrooms: null, bathrooms: null, listPrice: null };
/** The wishes on their own, in words. */
export const wishLines = (wishes: BuyerWishes): Pick<WishCheck, "key" | "label" | "wanted">[] => checkWishes(wishes, NO_HOME);

export interface Fit {
  checks: WishCheck[];
  /** At least one wish is met and none is known not to be. */
  isFit: boolean;
  unknownCount: number;
}

function fitOf(wishes: BuyerWishes, home: ListedHome): Fit {
  const checks = checkWishes(wishes, home);
  const has = (state: WishState): number => checks.filter((check) => check.state === state).length;
  return { checks, isFit: has("notMet") === 0 && has("met") > 0, unknownCount: has("unknown") };
}

/** Those that meet all that is known first, then those with the least unknown, then by name. No order says one person or home is better. */
const inOrder = <T extends Fit>(fits: readonly T[], nameOf: (fit: T) => string): T[] =>
  [...fits].sort((a, b) => Number(b.isFit) - Number(a.isFit) || a.unknownCount - b.unknownCount || nameOf(a).localeCompare(nameOf(b)));

/** What is known of a listing's home: the facts of its valuation where it has one, else those saved with the property. */
export function listedHome(listing: Pick<Listing, "propertyId" | "clientId" | "listPrice">, record: HomeRecord | null, valuations: readonly Valuation[]): ListedHome | null {
  const home = appointmentHome(record, appointmentWork(valuations, listing));
  return home === null ? null : { ...home, listPrice: listing.listPrice };
}

/** Signed or active. Before signing it is not yours to offer; under contract or closed it is no longer to be had. */
export const canBeOffered = ({ stage }: Pick<Listing, "stage">): boolean => stage === "signed" || stage === "active";
export const isNotOnMarketYet = ({ stage }: Pick<Listing, "stage">): boolean => stage === "signed";

const isSeller = (client: Client, listing: Pick<Listing, "propertyId" | "clientId">): boolean =>
  listing.clientId === client.id || client.propertyIds.includes(listing.propertyId);
const canBeOfferedHomes = ({ stage, doNotContact }: Client): boolean => stage !== "closed" && doNotContact !== true;

export interface BuyerFit extends Fit {
  client: Client;
  /** The day the wishes were noted. */
  notedOn: string;
}

export function buyersFor(listing: Listing, home: ListedHome, clients: readonly Client[]): BuyerFit[] {
  if (!canBeOffered(listing)) return [];
  const buyers = clients.flatMap((client) => (client.buying === undefined || !canBeOfferedHomes(client) || isSeller(client, listing) ? [] : [{ client, notedOn: client.buying.notedOn, ...fitOf(client.buying, home) }]));
  return inOrder(buyers, ({ client }) => client.name);
}

export interface ListingFit extends Fit {
  listing: Listing;
  home: ListedHome;
}

/** `homeOf` is null for a property that is not on hand: nothing can be said about it. */
export function listingsFor(client: Client, listings: readonly Listing[], homeOf: (listing: Listing) => ListedHome | null): ListingFit[] {
  const { buying } = client;
  if (buying === undefined || !canBeOfferedHomes(client)) return [];
  const homes = listings.flatMap((listing) => {
    const home = canBeOffered(listing) && !isSeller(client, listing) ? homeOf(listing) : null;
    return home === null ? [] : [{ listing, home, ...fitOf(buying, home) }];
  });
  return inOrder(homes, ({ home }) => home.title);
}
