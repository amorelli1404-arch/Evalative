/**
 * lib/marketMap.ts
 *
 * What the market map shows. Homes are marks at the coordinates their file or
 * lookup gives; one without any is listed beside the map and never placed by
 * guesswork. Areas are circles at the center of their ZIP code (Census
 * Bureau), else at the middle of the homes that have coordinates, colored by
 * one figure at a time. Every figure is counted or a median of the homes
 * behind it, and is left out where there are too few.
 */

import { buyersOf, matchesBuyer, isSameArea, priceText, type Buyer } from "./buyerSearch";
import type { Client } from "./clients";
import { daysText } from "./daysText";
import { marketChanges } from "./marketChanges";
import { CURRENT_DAYS, forSaleNow, reductionOf, shareOf, type Owner, type Ownership } from "./marketOffices";
import { MIN_SAMPLE, areaFigures, areaKey, areasOf, daysBefore, listedSince, salesIn, sampleText, type MarketFigure, type MarketPeriod, type MarketRecord } from "./marketRecords";
import { marketSnapshot } from "./marketSnapshot";
import type { PropertyType } from "./propertyTypes";
import { formatAsOf } from "./sourceMeta";
import { addressKey } from "./valuations";

/** A home this many days on the market or fewer is a new listing. */
export const NEW_LISTING_DAYS = 30;

export const HOME_LAYERS = {
  competitors: { label: "Competitor listings", rule: "Homes for sale whose listing office is not yours." },
  reduced: { label: "Price reductions", rule: "Homes for sale that ask less than in the file before, or than their original list price." },
  fresh: { label: "New listings", rule: `Homes for sale that came on the market in the last ${NEW_LISTING_DAYS} days.` },
  sold: { label: "Recently sold", rule: "Homes that sold in the chosen period." },
  comparables: { label: "Comparable sales", rule: "Sales that match the chosen valuation: same area, last 12 months, close in size and rooms." },
  lookup: { label: "Looked-up listings", rule: "Homes for sale near the property you have open, from its last lookup." },
} as const;
export type HomeLayer = keyof typeof HOME_LAYERS;
export const HOME_LAYER_KEYS = Object.keys(HOME_LAYERS) as HomeLayer[];

export const AREA_LAYERS = {
  pricePerSqft: { label: "Price per square foot", rule: "Median of the homes sold in the period." },
  days: { label: "Selling time", rule: "Median days on market of the homes sold in the period." },
  share: { label: "Your market share", rule: "Your part of the homes sold in the period, by listing office." },
  coverage: { label: "Your listing coverage", rule: `Your part of the homes for sale now, by listing office. A listing in no file from the last ${CURRENT_DAYS} days is not counted.` },
  demand: { label: "Buyer demand", rule: "How many of your open buyers want this area." },
  trend: { label: "Price trend", rule: "Median sold price of the period against the same number of months before. Choose a property type to see its own trend." },
  activity: { label: "Listing activity", rule: "New listings, price changes and ended listings in your newest file." },
} as const;
export type AreaLayer = keyof typeof AREA_LAYERS;
export const AREA_LAYER_KEYS = Object.keys(AREA_LAYERS) as AreaLayer[];

export interface MapFilters {
  /** Null is every area. */
  area: string | null;
  type: PropertyType | null;
  months: MarketPeriod;
  minPrice: number | null;
  maxPrice: number | null;
}

export type Place = readonly [latitude: number, longitude: number];
/** ZIP code centers that have been read so far. */
export type ZipCenters = ReadonlyMap<string, Place>;

/** A looked-up listing, as the service returns it. */
export interface LookedUpHome {
  formatted_address: string;
  listing_price: number | null;
  square_footage: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  days_on_market: number | null;
  distance_miles: number | null;
  latitude: number | null;
  longitude: number | null;
}

export interface MapHome {
  id: string;
  layers: HomeLayer[];
  address: string;
  /** Empty for a looked-up listing, whose address is one line. */
  area: string;
  kind: "asking" | "sold";
  owner: Owner;
  price: number | null;
  place: Place | null;
  facts: { label: string; value: string }[];
  /** Why it is in its layers, one line for each. */
  evidence: string[];
  source: string;
  asOf: string | null;
  record: MarketRecord | null;
}

const money = (value: number): string => `$${Math.round(value).toLocaleString("en-US")}`;
const dayText = (day: string): string => formatAsOf(day) ?? day;
const placeOfRecord = ({ latitude, longitude }: MarketRecord): Place | null => (latitude === undefined || longitude === undefined ? null : [latitude, longitude]);
const isInRange = (value: number | null, { minPrice, maxPrice }: MapFilters): boolean => (minPrice === null && maxPrice === null) || (value !== null && (minPrice === null || value >= minPrice) && (maxPrice === null || value <= maxPrice));

/** The records of the chosen area and kind of home. One whose file does not name its kind is not taken for the chosen one. */
export const filtered = (records: readonly MarketRecord[], { area, type }: Pick<MapFilters, "area" | "type">): MarketRecord[] =>
  records.filter((record) => (area === null || areaKey(record.area) === areaKey(area)) && (type === null || record.propertyType === type));

function factsOf(record: MarketRecord, owner: Owner): MapHome["facts"] {
  const { kind, soldOn, sqft, bedrooms, bathrooms, daysOnMarket, price, office } = record;
  return [
    ...(kind === "sold" && soldOn !== null ? [{ label: "Sold on", value: dayText(soldOn) }] : []),
    { label: "Listing office", value: office === undefined ? "Not in the file" : `${office}${owner === "ours" ? " (yours)" : ""}` },
    { label: "Living area", value: sqft === null ? "Not in the file" : `${sqft.toLocaleString("en-US")} sq ft, ${money(price / sqft)} per sq ft` },
    ...(bedrooms === undefined && bathrooms === undefined ? [] : [{ label: "Rooms", value: [bedrooms === undefined ? "" : `${bedrooms} bed`, bathrooms === undefined ? "" : `${bathrooms} bath`].filter((part) => part !== "").join(", ") }]),
    { label: "Days on market", value: daysOnMarket === null ? "Not in the file" : `${daysText(daysOnMarket)}${kind === "asking" ? ` on ${dayText(record.importedOn)}` : ""}` },
  ];
}

const isFresh = (record: MarketRecord, today: string): boolean => record.daysOnMarket !== null && listedSince(record) >= daysBefore(today, NEW_LISTING_DAYS);

interface MapInput {
  records: readonly MarketRecord[];
  filters: MapFilters;
  ownership: Ownership;
  /** The sales that match the chosen valuation, by record id, and what it is of. */
  comparables: { ids: ReadonlySet<string>; title: string } | null;
  lookedUp: { homes: readonly LookedUpHome[]; source: string; asOf: string | null } | null;
  today: string;
}

/** Every home of any layer, each once with all the layers it is in. */
export function mapHomes({ records, filters, ownership, comparables, lookedUp, today }: MapInput): MapHome[] {
  const here = filtered(records, filters);
  const recent = new Set((filters.area === null ? areasOf(here) : [filters.area]).flatMap((area) => salesIn(here, area, filters.months, today)).map(({ id }) => id));
  const current = new Set(forSaleNow(here, today).map(({ id }) => id));
  // A lookup knows where a home stands that the file does not place.
  const known = new Map((lookedUp?.homes ?? []).flatMap((home) => (home.latitude === null || home.longitude === null ? [] : [[addressKey(home.formatted_address.split(",")[0]), home] as const])));
  const placeFor = (record: MarketRecord): Place | null => {
    const own = placeOfRecord(record);
    if (own !== null) return own;
    const home = known.get(addressKey(record.address));
    const isHere = home !== undefined && isSameArea(home.formatted_address.split(",").slice(1).join(","), record.area);
    return isHere && home.latitude !== null && home.longitude !== null ? [home.latitude, home.longitude] : null;
  };
  const own = here.flatMap((record): MapHome[] => {
    if (!isInRange(record.price, filters)) return [];
    const isForSale = current.has(record.id);
    const isMatch = record.kind === "sold" && comparables !== null && comparables.ids.has(record.id);
    if (!isForSale && !recent.has(record.id) && !isMatch) return [];
    const owner = ownership.ownerOf(record);
    const reduction = isForSale ? reductionOf(record) : null;
    const layers: [HomeLayer, string][] = [
      ...(isMatch ? [["comparables", `Matches your valuation of ${comparables.title}.`] as [HomeLayer, string]] : []),
      ...(reduction !== null ? [["reduced", `Price lowered from ${money(reduction.from)}, by ${(((reduction.from - record.price) / reduction.from) * 100).toFixed(1)}%${reduction.basis === "file" ? ", since the file before" : ", since it was first listed"}.`] as [HomeLayer, string]] : []),
      ...(isForSale && isFresh(record, today) ? [["fresh", `On the market since ${dayText(listedSince(record))}.`] as [HomeLayer, string]] : []),
      ...(isForSale && owner === "other" ? [["competitors", `Listed by ${record.office}.`] as [HomeLayer, string]] : []),
      ...(recent.has(record.id) ? [["sold", `Sold for ${money(record.price)}${record.listPrice === undefined ? "" : `, last listed at ${money(record.listPrice)}`}.`] as [HomeLayer, string]] : []),
    ];
    if (layers.length === 0) return [];
    return [{
      id: record.id, layers: layers.map(([layer]) => layer), address: record.address, area: record.area, kind: record.kind === "sold" ? "sold" : "asking", owner, price: record.price, place: placeFor(record),
      facts: factsOf(record, owner), evidence: layers.map(([, text]) => text), source: record.source, asOf: record.importedOn, record,
    }];
  });
  // A lookup names no kind of home, and its area is part of the address.
  const looked = lookedUp === null || filters.type !== null ? [] : lookedUp.homes.flatMap((home, index): MapHome[] => {
    const locality = home.formatted_address.split(",").slice(1).join(",");
    if (!isInRange(home.listing_price, filters) || (filters.area !== null && !isSameArea(locality, filters.area))) return [];
    return [{
      id: `lookup-${index}`, layers: ["lookup"], address: home.formatted_address, area: "", kind: "asking", owner: "unknown", price: home.listing_price,
      place: home.latitude === null || home.longitude === null ? null : [home.latitude, home.longitude],
      facts: [
        { label: "Living area", value: home.square_footage === null ? "Not reported" : `${home.square_footage.toLocaleString("en-US")} sq ft` },
        { label: "Rooms", value: [home.bedrooms === null ? "" : `${home.bedrooms} bed`, home.bathrooms === null ? "" : `${home.bathrooms} bath`].filter((part) => part !== "").join(", ") || "Not reported" },
        { label: "Days on market", value: home.days_on_market === null ? "Not reported" : daysText(home.days_on_market) },
        ...(home.distance_miles === null ? [] : [{ label: "Distance", value: `${home.distance_miles.toFixed(1)} mi from your open property` }]),
      ],
      evidence: ["For sale near the property you have open. This is an asking price, not a sale."], source: lookedUp.source, asOf: lookedUp.asOf, record: null,
    }];
  });
  return [...own, ...looked];
}

export const homesIn = (homes: readonly MapHome[], layers: readonly HomeLayer[]): MapHome[] => homes.filter((home) => home.layers.some((layer) => layers.includes(layer)));

// ---------------------------------------------------------------------------
// Areas
// ---------------------------------------------------------------------------

export interface MapArea {
  area: string;
  place: Place | null;
  /** What the place is: the center of the ZIP code, or the middle of so many homes. */
  placeText: string;
  /** Null where there is too little to say. */
  value: number | null;
  /** The value in words, short enough for the map; why there is none otherwise. */
  text: string;
  /** What it is made of. */
  detail: string;
  isCounted: boolean;
  source: string;
  asOf: string | null;
  /** The homes behind it. */
  records: MarketRecord[];
}

export const ZIP_CODE = /^\d{5}$/;

function placeOfArea(area: string, records: readonly MarketRecord[], centers: ZipCenters): Pick<MapArea, "place" | "placeText"> {
  const center = centers.get(area);
  if (center !== undefined) return { place: center, placeText: "Shown at the center of the ZIP code." };
  const places = records.flatMap((record) => placeOfRecord(record) ?? []);
  const count = places.length / 2;
  if (count === 0) return { place: null, placeText: "Not on the map: this area has no ZIP code and no home with coordinates." };
  const mean = (at: 0 | 1): number => places.filter((_, index) => index % 2 === at).reduce((sum, value) => sum + value, 0) / count;
  return { place: [mean(0), mean(1)], placeText: `Shown in the middle of its ${count === 1 ? "one home" : `${count.toLocaleString("en-US")} homes`} with coordinates.` };
}

type AreaFact = Pick<MapArea, "value" | "text" | "detail" | "records"> & { isCounted?: boolean };
const plural = (count: number, one: string, many = `${one}s`): string => `${count.toLocaleString("en-US")} ${count === 1 ? one : many}`;
const tooFew = (figure: Pick<MarketFigure, "count">, records: MarketRecord[], what: string): AreaFact => ({ value: null, text: "Too few sales", detail: `${plural(figure.count, "sale")} ${what}. It takes ${MIN_SAMPLE}.`, records });

interface AreaInput {
  records: readonly MarketRecord[];
  filters: MapFilters;
  ownership: Ownership;
  clients: readonly Client[];
  centers: ZipCenters;
  today: string;
}

function demandIn(area: string, buyers: readonly Buyer[], listed: readonly MarketRecord[]): AreaFact {
  const here = buyers.filter(({ areas }) => areas.some((wanted) => isSameArea(wanted, area)));
  const matching = listed.filter((home) => here.some((buyer) => matchesBuyer(home, buyer)));
  const [lows, highs] = [here.flatMap(({ search }) => search.minPrice ?? []), here.flatMap(({ search }) => search.maxPrice ?? [])];
  const range = here.length < 2 ? null : priceText(lows.length === here.length ? Math.min(...lows) : null, highs.length === here.length ? Math.max(...highs) : null);
  return { value: here.length, text: plural(here.length, "buyer"), detail: `${plural(here.length, "open buyer wants", "open buyers want")} this area${range === null ? "" : `, together ${range}`}. ${plural(matching.length, "home")} for sale here ${matching.length === 1 ? "matches" : "match"} at least one of them.`, records: matching, isCounted: true };
}

/** One figure for every area. With `demand`, also for areas that buyers want and no file has. */
export function mapAreas(layer: AreaLayer, { records, filters, ownership, clients, centers, today }: AreaInput): MapArea[] {
  const here = filtered(records, filters);
  const all = areasOf(records);
  const buyers = buyersOf(clients).filter(({ search }) => filters.type === null || search.propertyTypes.length === 0 || search.propertyTypes.includes(filters.type));
  const wanted = layer !== "demand" ? [] : buyers.flatMap(({ areas }) => areas).filter((name) => !all.some((area) => isSameArea(name, area)));
  const names = [...(filters.area === null ? all : all.filter((area) => areaKey(area) === areaKey(filters.area ?? ""))), ...(filters.area === null ? Array.from(new Set(wanted)) : [])];
  const byArea = new Map<string, MarketRecord[]>();
  here.forEach((record) => { const list = byArea.get(areaKey(record.area)); if (list === undefined) byArea.set(areaKey(record.area), [record]); else list.push(record); });
  const changes = layer === "activity" ? marketChanges(here, null, today) : null;
  const newestImport = records.reduce((day, { importedOn }) => (importedOn > day ? importedOn : day), "");
  const isFirstFile = layer === "activity" && new Set(records.map(({ importId }) => importId)).size < 2 && !records.some(({ previousPrice }) => previousPrice !== undefined);

  const factFor = (area: string, own: readonly MarketRecord[]): AreaFact => {
    const sales = salesIn(own, area, filters.months, today);
    if (layer === "days" || layer === "pricePerSqft") {
      const figure = areaFigures(own, area, filters.months, today)[layer];
      const used = sales.filter(({ daysOnMarket, sqft }) => (layer === "days" ? daysOnMarket : sqft) !== null);
      if (figure.value === null) return tooFew(figure, used, layer === "days" ? "with days on market" : "with a size");
      return { value: figure.value, text: layer === "days" ? daysText(figure.value) : `${money(figure.value)}/sq ft`, detail: `Median of ${sampleText(figure)}.`, records: used };
    }
    if (layer === "share" || layer === "coverage") {
      const homes = layer === "share" ? sales : forSaleNow(own, today);
      const { ours, known, total, percent } = shareOf(homes, ownership);
      const what = layer === "share" ? "sold" : "for sale";
      if (!ownership.isKnown) return { value: null, text: "Office not chosen", detail: "Choose your office under Competitors first.", records: homes };
      if (percent === null) return { value: null, text: "Too few homes", detail: `${known} of ${plural(total, "home")} ${what} name their listing office. It takes ${MIN_SAMPLE}.`, records: homes };
      return { value: percent, text: `${Math.round(percent)}%`, detail: `${ours} of ${known} homes ${what} are yours.${known < total ? ` ${plural(total - known, "more home", "more homes")} name no office and ${total - known === 1 ? "is" : "are"} not counted.` : ""}`, records: homes };
    }
    if (layer === "demand") return demandIn(area, buyers, forSaleNow(own, today));
    if (layer === "trend") {
      const { price } = marketSnapshot(own, area, filters.months, today);
      if (price.percent === null) return { value: null, text: "Too few sales", detail: `${price.now.count} sales in the last ${filters.months} months and ${price.before.count} in the ${filters.months} before. It takes ${MIN_SAMPLE} in both.`, records: sales };
      return { value: price.percent, text: `${price.percent > 0 ? "+" : ""}${price.percent.toFixed(1)}%`, detail: `Median sold price ${money(price.now.value ?? 0)}, from ${money(price.before.value ?? 0)}. ${price.now.count} sales against ${price.before.count} before. Different homes sold in each period, so this is not one home's change in value.`, records: sales };
    }
    if (changes === null || isFirstFile) return { value: null, text: "One file only", detail: "Import a second file to see what changed.", records: [] };
    const isHere = ({ area: name }: MarketRecord): boolean => areaKey(name) === areaKey(area);
    const [listings, priceChanges, ended, sold] = [changes.listings, changes.priceChanges, changes.ended, changes.sales].map((list) => (list as MarketRecord[]).filter(isHere));
    const count = listings.length + priceChanges.length + ended.length;
    return { value: count, text: plural(count, "change"), detail: `${plural(listings.length, "new listing")}, ${plural(priceChanges.length, "price change")}, ${plural(ended.length, "ended listing")}. ${plural(sold.length, "new sale")} besides.`, records: [...listings, ...priceChanges, ...ended], isCounted: true };
  };

  return names.map((area): MapArea => {
    const own = byArea.get(areaKey(area)) ?? [];
    const fact = factFor(area, own);
    const isDemand = layer === "demand";
    const sources = Array.from(new Set(fact.records.map(({ source }) => source).filter((source) => source !== ""))).join(", ");
    const newest = fact.records.map(({ importedOn }) => importedOn).sort().pop() ?? null;
    return { area, ...placeOfArea(area, records.filter((record) => areaKey(record.area) === areaKey(area)), centers), ...fact, isCounted: fact.isCounted ?? false, source: isDemand ? "Your clients and imported files" : sources || "Your imported files", asOf: isDemand ? today : newest ?? (newestImport || null) };
  }).sort((a, b) => (b.value ?? Number.NEGATIVE_INFINITY) - (a.value ?? Number.NEGATIVE_INFINITY) || a.area.localeCompare(b.area));
}

/** How strongly an area is colored, 1 to 5, between the lowest and the highest of those shown. A trend is colored by its distance from no change. */
export function strengthOf(value: number, values: readonly number[]): number {
  const [low, high] = [Math.min(...values), Math.max(...values)];
  return high === low ? 3 : 1 + Math.round(((value - low) / (high - low)) * 4);
}

export interface Coverage {
  records: number;
  withPlace: number;
  withOffice: number;
  withType: number;
  /** For sale in the files, but in none from the last CURRENT_DAYS days. */
  stale: number;
  newest: string | null;
  oldestSale: string | null;
  newestSale: string | null;
  sources: string[];
}

/** What the files have and lack, so nobody reads the map as the whole market. */
export function coverageOf(records: readonly MarketRecord[], today: string): Coverage {
  const sold = records.flatMap(({ soldOn }) => soldOn ?? []).sort();
  return {
    records: records.length,
    withPlace: records.filter((record) => record.latitude !== undefined).length,
    withOffice: records.filter(({ office }) => office !== undefined).length,
    withType: records.filter(({ propertyType }) => propertyType !== undefined).length,
    stale: records.filter(({ kind }) => kind === "asking").length - forSaleNow(records, today).length,
    newest: records.map(({ importedOn }) => importedOn).sort().pop() ?? null,
    oldestSale: sold[0] ?? null, newestSale: sold[sold.length - 1] ?? null,
    sources: Array.from(new Set(records.map(({ source }) => source).filter((source) => source !== ""))),
  };
}
