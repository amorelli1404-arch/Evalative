/**
 * lib/sampleAgency.ts
 *
 * A made-up agency for the public demo: its clients, properties, listings,
 * comparables, valuations and market records. Its leads and closed deals are in
 * sampleLeads.ts and sampleProfit.ts. Every name, address and figure is invented, and the
 * banner above the sample dashboard (SampleNote.tsx) says so. They are never written to storage and
 * never mixed with a real client or listing.
 *
 * Dates are counted back from today, so the sample does not grow old. Costs
 * of a sale are left out where the agent has to decide them: no commission is
 * ever suggested, not even in a sample.
 */

import { DEMO_SUBJECT, offsetCoordinates } from "./demo/demoSubject";
import type { ActivityKind, BuyerActivity, SellerUpdate } from "./buyerActivity";
import { withFeature, withRates, type AdjustmentRates, type FeatureRate } from "./adjustmentRates";
import type { ReportBranding } from "./api/client";
import type { AgencyRecords } from "./agencyRepository";
import type { Client } from "./clients";
import type { MarketRecord } from "./marketRecords";
import { NO_PRICES, type Listing, type MapPlace, type TypicalDays } from "./listings";
import { EMPTY_COSTS } from "./netSheet";
import { median, type PricingComparable } from "./pricingStrategy";
import type { PropertyRecord } from "./propertyRecords";
import { DEFAULT_NEXT_STEPS, type Valuation, type ValuationComparable, type ValuationProperty } from "./valuations";

const SAMPLE_PREFIX = "sample-";
const SAMPLE_TYPE = "Single-family home";
export const isSampleId = (id: string | null | undefined): boolean => typeof id === "string" && id.startsWith(SAMPLE_PREFIX);

/** The sample property that is also the workspace's own sample, so its analysis can be opened. */
export const ANALYZABLE_SAMPLE_ID = "sample-property-1";

const SAMPLE_AGENT = "Alex Sample";
export const SAMPLE_BRANDING: ReportBranding = {
  agency_name: "Sample Realty Group",
  contact_name: SAMPLE_AGENT,
  phone: "(555) 555-0100",
  email: "agent@example.com",
  website: "https://example.com",
  license_number: "SAMPLE",
};

interface SampleProperty {
  id: string;
  title: string;
  value: number;
  sqft: number;
  beds: number;
  baths: number;
  rent: number;
}

const HOMES: readonly SampleProperty[] = [
  { id: ANALYZABLE_SAMPLE_ID, title: "18 Sample Lane", value: 425_000, sqft: 1900, beds: 3, baths: 2, rent: 2400 },
  { id: "sample-property-2", title: "42 Example Court", value: 610_000, sqft: 2400, beds: 4, baths: 3, rent: 3500 },
  { id: "sample-property-3", title: "7 Placeholder Road", value: 338_000, sqft: 1420, beds: 3, baths: 1.5, rent: 2150 },
  { id: "sample-property-4", title: "210 Demo Avenue", value: 295_000, sqft: 1180, beds: 2, baths: 1, rent: 2050 },
  { id: "sample-property-5", title: "77 Demo Avenue", value: 289_000, sqft: 1150, beds: 2, baths: 1, rent: 1950 },
];

export const SAMPLE_PROPERTIES: readonly PropertyRecord[] = HOMES.map((home) => ({
  id: home.id,
  title: home.title,
  locality: "Sampleton",
  status: "own",
  statusLabel: "Sample data",
  value: home.value,
  monthlyCashFlow: null,
  isActive: false,
  client: null,
  propertyType: "Single Family",
  bedrooms: home.beds,
  bathrooms: home.baths,
  livingAreaSqft: home.sqft,
  equity: null,
  monthlyRent: home.rent,
  grossYieldPercent: null,
  valuedAt: null,
  movement: null,
  purchasePrice: null,
}));

/** Price, square feet and days on market of each made-up comparable. */
const COMPARABLES: Record<string, readonly (readonly [price: number, sqft: number, days: number, miles: number])[]> = {
  "sample-property-2": [[589_000, 2310, 16, 0.3], [624_900, 2480, 24, 0.5], [599_500, 2350, 21, 0.4], [648_000, 2560, 33, 0.7], [575_000, 2280, 12, 0.6]],
  "sample-property-3": [[329_900, 1390, 19, 0.2], [345_000, 1450, 25, 0.4], [318_500, 1340, 28, 0.6], [352_000, 1500, 31, 0.5]],
  "sample-property-4": [[289_000, 1150, 14, 0.3], [299_900, 1210, 27, 0.5], [281_500, 1120, 22, 0.4]],
};

/** The sample home stands beside the very sales its valuation uses, so its two presentations tell one story. */
export function sampleComparables(propertyId: string): PricingComparable[] {
  if (propertyId === ANALYZABLE_SAMPLE_ID) {
    return SAMPLE_SALES.map(([address, price, sqft, , , distanceMiles], index) => ({ id: `${propertyId}-${index}`, address, price, sqft, distanceMiles, daysOnMarket: daysOnMarketOf(address), kind: "sold", source: "sample" }));
  }
  return (COMPARABLES[propertyId] ?? []).map(([price, sqft, days, miles], index) => ({ id: `${propertyId}-${index}`, address: `Sample listing ${index + 1}`, price, sqft, distanceMiles: miles, daysOnMarket: days, kind: "asking", source: "sample" }));
}

export function sampleTypicalDays(propertyId: string): TypicalDays | null {
  const comparables = sampleComparables(propertyId);
  const days = median(comparables.flatMap((comp) => (comp.daysOnMarket === null ? [] : [comp.daysOnMarket])));
  return days === null ? null : { days, basis: `median of ${comparables.length} sample homes`, kind: "sample" };
}

/** One made-up rate for each difference, the same for every sale. */
const PORCH = { id: "porch", name: "Covered porch", amount: 4_000 };
const KITCHEN = { id: "kitchen", name: "Remodeled kitchen", amount: 6_000 };
const SAMPLE_RATES: AdjustmentRates = { sqft: 50, bedroom: 5_000, bathroom: 18_000, features: [PORCH, KITCHEN] };

/** A made-up sale: price, square feet, bedrooms, bathrooms, miles away, days since it sold, and a feature only one of the two homes has. */
type SampleSale = readonly [address: string, price: number, sqft: number, beds: number, baths: number, miles: number, daysAgo: number, feature?: FeatureRate, hasIt?: boolean];

const SAMPLE_SALES: readonly SampleSale[] = [
  ["11 Sample Lane", 418_000, 1860, 3, 2, 0.1, 38, PORCH, false],
  ["94 Specimen Street", 436_500, 1980, 3, 2.5, 0.3, 71],
  ["5 Mockingbird Close", 409_000, 1790, 3, 2, 0.4, 96],
  ["230 Model Drive", 442_000, 2010, 4, 2, 0.6, 124, KITCHEN, true],
  ["62 Pretend Avenue", 421_500, 1900, 3, 2, 0.5, 158],
];
const SAMPLE_SOURCE = "Sample MLS export";

function sampleSales(day: (offset: number) => string): ValuationComparable[] {
  const sales = SAMPLE_SALES.map(([address, price, sqft, bedrooms, bathrooms, distanceMiles, daysAgo, feature, hasIt = false], index): ValuationComparable => ({
    id: `sample-sale-${index + 1}`, address, kind: "sold", price, soldOn: day(-daysAgo), sqft, bedrooms, bathrooms, distanceMiles, source: SAMPLE_SOURCE, propertyType: SAMPLE_TYPE, isIncluded: true, leftOutReason: "",
    adjustments: feature === undefined ? [] : withFeature({ adjustments: [] }, feature, hasIt),
  }));
  const other: Pick<ValuationComparable, "bedrooms" | "bathrooms" | "source" | "propertyType" | "adjustments"> = { bedrooms: 3, bathrooms: 2, source: SAMPLE_SOURCE, propertyType: SAMPLE_TYPE, adjustments: [] };
  return [
    ...sales,
    { ...other, id: "sample-sale-6", address: "8 Fictional Way", kind: "sold", price: 512_000, soldOn: day(-52), sqft: 2650, distanceMiles: 1.4, isIncluded: false, leftOutReason: "Much larger, on a corner lot" },
    { ...other, id: "sample-sale-7", address: "31 Sample Lane", kind: "asking", price: 439_900, soldOn: null, sqft: 1940, distanceMiles: 0.2, isIncluded: true, leftOutReason: "" },
  ];
}

/** Homes that sold in the made-up market: price, square feet, days since the sale and days on market. */
const SAMPLE_MARKET: readonly (readonly [address: string, area: string, price: number, sqft: number, daysAgo: number, days: number])[] = [
  ["73 Trial Court", "Sampleton", 424_000, 1890, 9, 27],
  ["11 Sample Lane", "Sampleton", 418_000, 1860, 38, 19],
  ["94 Specimen Street", "Sampleton", 436_500, 1980, 71, 26],
  ["5 Mockingbird Close", "Sampleton", 409_000, 1790, 96, 31],
  ["230 Model Drive", "Sampleton", 442_000, 2010, 124, 17],
  ["62 Pretend Avenue", "Sampleton", 421_500, 1900, 158, 24],
  ["77 Demo Avenue", "Sampleton", 289_000, 1150, 44, 22],
  ["19 Trial Court", "Sampleton", 301_500, 1220, 83, 28],
  ["8 Fictional Way", "Sampleton", 512_000, 2650, 52, 41],
  ["140 Specimen Street", "Sampleton", 372_000, 1610, 201, 14],
  ["3 Example Court", "Sampleton", 598_000, 2380, 233, 35],
  ["51 Placeholder Road", "Sampleton", 344_500, 1450, 287, 21],
  ["22 Mockingbird Close", "Sampleton", 405_000, 1880, 214, 30],
  ["87 Model Drive", "Sampleton", 428_000, 1990, 256, 34],
  ["15 Pretend Avenue", "Sampleton", 399_000, 1850, 318, 27],
  ["64 Specimen Street", "Sampleton", 416_000, 1930, 360, 36],
  ["12 Example Hill", "Exampleville", 455_000, 2050, 29, 33],
  ["40 Example Hill", "Exampleville", 471_000, 2120, 88, 27],
  ["6 Sample Mill Road", "Exampleville", 438_500, 1940, 140, 38],
];
const daysOnMarketOf = (address: string): number | null => SAMPLE_MARKET.find(([sold]) => sold === address)?.[5] ?? null;

/** And homes for sale there: asking price, square feet and days on market so far. */
const SAMPLE_ACTIVE: readonly (readonly [address: string, area: string, price: number, sqft: number, days: number, previousPrice?: number])[] = [
  ["31 Sample Lane", "Sampleton", 439_900, 1940, 12],
  ["118 Model Drive", "Sampleton", 465_000, 1990, 57, 479_000],
  ["9 Trial Court", "Sampleton", 319_900, 1240, 44, 319_900],
  ["27 Pretend Avenue", "Sampleton", 409_900, 1820, 8],
  ["55 Placeholder Road", "Sampleton", 329_900, 1400, 6],
  ["42 Example Court", "Sampleton", 635_000, 2400, 36],
  ["7 Placeholder Road", "Sampleton", 339_000, 1420, 9],
];
/** The agency's own listings among them. */
const SAMPLE_OWN_ACTIVE = ["42 Example Court", "7 Placeholder Road"];

/** Made-up offices, and a place for each home around a city center (lib/demo/demoSubject.ts): none is a real address. */
const SAMPLE_OFFICES = [SAMPLE_BRANDING.agency_name ?? "", "Placeholder Properties", "Demo and Partners Realty", "Specimen Homes"];
const SAMPLE_CENTERS: Record<string, readonly [number, number]> = { Sampleton: [30.25, -97.75], Exampleville: [30.31, -97.69] };
const SAMPLE_SPREAD = 0.034;

function sampleFacts(address: string, area: string, index: number, office = SAMPLE_OFFICES[index % SAMPLE_OFFICES.length]): Pick<MarketRecord, "office" | "propertyType" | "latitude" | "longitude"> {
  const [north, west] = SAMPLE_CENTERS[area] ?? SAMPLE_CENTERS.Sampleton;
  // Two steps that never fall together, so the homes spread out the same way every day.
  const [a, b] = [((index * 0.618) % 1) - 0.5, ((index * 0.414 + address.length * 0.13) % 1) - 0.5];
  return { office, propertyType: index % 5 === 3 ? "Townhouse" : SAMPLE_TYPE, latitude: Number((north + a * SAMPLE_SPREAD).toFixed(5)), longitude: Number((west + b * SAMPLE_SPREAD).toFixed(5)) };
}

/** The made-up files: one from a month ago, and one from today with what has happened since. */
const SAMPLE_FILE_GAP_DAYS = 30;
/** What the made-up homes were listed for, against what they sold for. */
const SAMPLE_LIST_MARKUPS = [1.01, 1.02, 1.005, 1.03, 0.995];
const toHundreds = (value: number): number => Math.round(value / 100) * 100;

function sampleListPrices(price: number, index: number): Pick<MarketRecord, "listPrice" | "originalPrice"> {
  const listPrice = toHundreds(price * SAMPLE_LIST_MARKUPS[index % SAMPLE_LIST_MARKUPS.length]);
  return { listPrice, originalPrice: index % 3 === 0 ? toHundreds(listPrice * 1.03) : listPrice };
}

/** Two bedrooms in the small ones; a home that is a comparable too has the rooms it has there. */
function sampleRooms(address: string, sqft: number): Pick<MarketRecord, "bedrooms" | "bathrooms"> {
  const sale = SAMPLE_SALES.find(([sold]) => sold === address);
  if (sale !== undefined) return { bedrooms: sale[3], bathrooms: sale[4] };
  return sqft < 1_500 ? { bedrooms: 2, bathrooms: 1 } : { bedrooms: 3, bathrooms: 2 };
}

function sampleMarket(day: (offset: number) => string): MarketRecord[] {
  const now = { source: SAMPLE_SOURCE, importId: "sample-import-2", importedOn: day(0) };
  const before = { source: SAMPLE_SOURCE, importId: "sample-import-1", importedOn: day(-SAMPLE_FILE_GAP_DAYS) };
  return [
    ...SAMPLE_MARKET.map(([address, area, price, sqft, daysAgo, daysOnMarket], index): MarketRecord => ({
      ...(daysAgo < SAMPLE_FILE_GAP_DAYS ? now : before), id: `sample-market-${index + 1}`, address, area, kind: "sold", price, soldOn: day(-daysAgo), sqft, daysOnMarket, ...sampleRooms(address, sqft), ...sampleListPrices(price, index), ...sampleFacts(address, area, index),
    })),
    ...SAMPLE_ACTIVE.map(([address, area, price, sqft, daysOnMarket, previousPrice], index): MarketRecord => ({
      ...now, id: `sample-active-${index + 1}`, address, area, kind: "asking", price, soldOn: null, sqft, daysOnMarket, ...sampleRooms(address, sqft), ...sampleFacts(address, area, index + 30, SAMPLE_OWN_ACTIVE.includes(address) ? SAMPLE_OFFICES[0] : SAMPLE_OFFICES[1 + (index % 3)]), ...(previousPrice !== undefined && { previousPrice }), ...(previousPrice !== undefined && price < previousPrice && { lastCut: { from: previousPrice, seenOn: day(0) } }),
    })),
    { ...now, id: "sample-ended-1", address: "36 Pretend Avenue", area: "Sampleton", kind: "off", offStatus: "expired", offOn: day(-6), price: 389_000, soldOn: null, sqft: 1760, daysOnMarket: 92 },
  ];
}

const MS_PER_DAY = 86_400_000;

/** The made-up homes stand around the center of the map's own sample, at no real address. */
const samplePlace = (miles: number, bearing: number): MapPlace => offsetCoordinates(DEMO_SUBJECT.latitude, DEMO_SUBJECT.longitude, miles, bearing);

/** What buyers did about a made-up listing: the kind, how many days ago, a note, and for an offer what was offered. */
type SampleAct = readonly [kind: ActivityKind, daysAgo: number, note: string, offer?: Pick<BuyerActivity, "amount" | "status">];
const SAMPLE_QUIETER: readonly SampleAct[] = [
  ["inquiry", 34, ""], ["showing", 33, "Liked the yard, found the kitchen dark."], ["inquiry", 30, ""], ["showing", 28, "Second visit of the same buyers."], ["showing", 24, "Said the price was above two others they saw."],
  ["offer", 22, "Asked for the closing costs to be paid.", { amount: 596_000, status: "declined" }], ["inquiry", 17, ""], ["showing", 10, "Compared it with a newer home nearby."], ["inquiry", 9, ""],
];
const SAMPLE_BUSY: readonly SampleAct[] = [
  ["inquiry", 8, ""], ["inquiry", 7, ""], ["showing", 6, "Liked the layout."], ["showing", 5, "Would need a home office."], ["inquiry", 4, ""], ["showing", 3, "Asked about the roof."], ["offer", 1, "Would close in 35 days.", { amount: 331_000, status: "open" }],
];
const sampleActivity = (key: string, day: (offset: number) => string, acts: readonly SampleAct[]): BuyerActivity[] =>
  acts.map(([kind, daysAgo, note, offer], index) => ({ id: `sample-activity-${key}-${index + 1}`, kind, on: day(-daysAgo), recordedAt: `${day(-daysAgo)}T${10 + index}:00:00.000Z`, note, ...offer, ...(offer?.status === "open" && { answerBy: day(1) }) }));

/** The update from eight days ago, with the figures as they stood. */
const sampleUpdate = (day: (offset: number) => string): SellerUpdate => ({
  id: "sample-update-1", on: day(-8), from: day(-14), to: day(-8), note: "Two buyers were interested this week. Both compared the price with other homes nearby.", steps: ["Look at the price together after the weekend."],
  listPrice: 635_000, listedOn: day(-36), originalPrice: 645_000, daysOnMarket: 28, typicalDays: null, typicalBasis: "", week: { inquiry: 1, showing: 1, offer: 0 }, sinceListed: { inquiry: 4, showing: 4, offer: 1 }, competing: null,
});

/** The day a past client bought, so that its anniversary is a few days away. */
const ANNIVERSARY_YEARS = 3;
const boughtOn = (anniversary: string): string => `${Number(anniversary.slice(0, 4)) - ANNIVERSARY_YEARS}${anniversary.slice(4).replace("-02-29", "-02-28")}`;

const homeOf = (home: SampleProperty): ValuationProperty => ({ address: home.title, locality: "Sampleton", sqft: home.sqft, bedrooms: home.beds, bathrooms: home.baths, yearBuilt: null, propertyType: SAMPLE_TYPE });

/** The sample agency as it stands on `today` (YYYY-MM-DD). */
export function sampleAgency(today: string): AgencyRecords {
  const day = (offset: number): string => new Date(Date.parse(`${today}T00:00:00Z`) + offset * MS_PER_DAY).toISOString().slice(0, 10);
  const at = (offset: number): string => `${day(offset)}T12:00:00.000Z`;
  const client = (key: number, rest: Pick<Client, "name" | "goal" | "stage" | "nextStep" | "nextStepOn" | "propertyIds" | "notes">, buying?: Client["buying"]): Client => ({
    id: `sample-client-${key}`, email: `client${key}@example.com`, phone: `(555) 555-010${key}`, addedAt: at(-20 - key), ...rest, ...(buying !== undefined && { buying }),
  });
  const listing = (key: number, rest: Partial<Listing> & Pick<Listing, "propertyId" | "clientId" | "stage" | "listPrice">): Listing => ({
    id: `sample-listing-${key}`, agent: SAMPLE_AGENT, nextTask: "", nextTaskOn: null, notes: "", appointmentOn: null, signedOn: null, listedOn: null, contractOn: null, closesOn: null,
    prices: NO_PRICES, costs: EMPTY_COSTS, comparables: [], typicalDaysEntered: null, presentation: "none", presentationOn: null, addedAt: at(-30), updatedAt: at(-key), ...rest,
  });
  const valuation = (key: number, home: SampleProperty, rest: Pick<Valuation, "clientId" | "comparables" | "prices" | "recommended" | "costs" | "step"> & Pick<Valuation, "rates">): Valuation => ({
    id: `sample-valuation-${key}`, propertyId: home.id, agent: SAMPLE_AGENT, hasDataRights: true, furthestStep: rest.step, nextSteps: [...DEFAULT_NEXT_STEPS], approval: null, approvedOn: null, addedAt: at(-9), updatedAt: at(-key),
    property: homeOf(home), ...rest,
  });
  const sales = sampleSales(day);
  return {
    decisions: [],
    watchedAreas: [],
    opportunitySettings: [],
    marketRecords: sampleMarket(day),
    clients: [
      client(1, { name: "Jordan Avery", goal: "sell", stage: "working", nextStep: "Review the three prices together", nextStepOn: day(0), propertyIds: [ANALYZABLE_SAMPLE_ID], notes: "Would like to close before the new school year." }),
      client(2, { name: "Priya Cole", goal: "sell", stage: "working", nextStep: "Call about the list price", nextStepOn: day(-2), propertyIds: ["sample-property-2"], notes: "" }),
      client(3, { name: "Marcus Bell", goal: "buy", stage: "new", nextStep: "Send three properties that fit their list", nextStepOn: day(3), propertyIds: [], notes: "" }, { minPrice: 300_000, maxPrice: 350_000, areas: ["Sampleton"], minBedrooms: 3, minBathrooms: 2, minSqft: 1_400, propertyTypes: [SAMPLE_TYPE], notedOn: day(-5) }),
      client(4, { name: "Elena Ruiz", goal: "invest", stage: "working", nextStep: "", nextStepOn: null, propertyIds: ["sample-property-3", "sample-property-4"], notes: "Compares cap rate first." }, { minPrice: null, maxPrice: 350_000, areas: ["Sampleton", "Exampleville"], minBedrooms: 2, minBathrooms: null, minSqft: null, propertyTypes: [], notedOn: day(-9) }),
      {
        ...client(5, { name: "Taylor Quinn", goal: "buy", stage: "closed", nextStep: "", nextStepOn: null, propertyIds: [], notes: "Bought their first home with us." }),
        pastDeals: [{ id: "sample-past-deal-1", address: "26 Mockingbird Close", locality: "Sampleton", closedOn: boughtOn(day(4)), agent: SAMPLE_AGENT }],
      },
      client(6, { name: "Robin Hale", goal: "sell", stage: "closed", nextStep: "", nextStepOn: null, propertyIds: ["sample-property-5"], notes: "" }),
    ],
    listings: [
      listing(1, { propertyId: ANALYZABLE_SAMPLE_ID, clientId: "sample-client-1", stage: "signed", listPrice: 425_000, nextTask: "Book the photographer", nextTaskOn: day(2), appointmentOn: day(-6), signedOn: day(-1), prices: { low: 409_000, middle: 425_000, high: 445_000 }, costs: { mortgagePayoff: 210_000, commissionPercent: null, closingCosts: 6_500, otherCosts: null }, presentation: "draft", presentationOn: day(-6), notes: "Side gate sticks. Lockbox on the front door.", place: samplePlace(0.5, 40) }),
      listing(2, { propertyId: "sample-property-2", clientId: "sample-client-2", stage: "active", listPrice: 635_000, signedOn: day(-41), listedOn: day(-36), prices: { low: 599_000, middle: 615_000, high: 635_000 }, costs: { mortgagePayoff: 402_000, commissionPercent: null, closingCosts: 8_900, otherCosts: 4_000 }, presentation: "ready", presentationOn: day(-43), originalPrice: 645_000, priceHistory: [{ id: day(-36), on: day(-36), price: 645_000 }, { id: day(-12), on: day(-12), price: 635_000 }], activity: sampleActivity("a", day, SAMPLE_QUIETER), sellerUpdates: [sampleUpdate(day)], place: samplePlace(0.9, 150) }),
      listing(3, { propertyId: "sample-property-3", clientId: "sample-client-4", stage: "active", listPrice: 339_000, nextTask: "Send the showing feedback", nextTaskOn: day(0), signedOn: day(-15), listedOn: day(-9), activity: sampleActivity("b", day, SAMPLE_BUSY), place: samplePlace(0.7, 270) }),
      listing(4, { propertyId: "sample-property-4", clientId: "sample-client-4", stage: "appointment", appointmentOn: day(1), listPrice: null, nextTask: "Confirm the appointment", nextTaskOn: day(0) }),
      listing(5, { propertyId: "sample-property-5", clientId: "sample-client-6", stage: "closed", listPrice: 291_500, appointmentOn: day(-112), signedOn: day(-104), listedOn: day(-98), contractOn: day(-76), closesOn: day(-44), originalPrice: 295_000, soldPrice: 289_000 }),
    ],
    valuations: [
      valuation(1, HOMES[0], { clientId: "sample-client-1", comparables: withRates(sales, homeOf(HOMES[0]), SAMPLE_RATES), rates: SAMPLE_RATES, prices: { low: 409_000, middle: 425_000, high: 445_000 }, recommended: "middle", costs: { mortgagePayoff: 210_000, commissionPercent: null, closingCosts: 6_500, otherCosts: null }, step: "proceeds" }),
      valuation(2, HOMES[3], {
        clientId: "sample-client-4", prices: NO_PRICES, recommended: null, costs: EMPTY_COSTS, step: "comparables",
        comparables: [["77 Demo Avenue", 289_000, 1150, 44], ["19 Trial Court", 301_500, 1220, 83]].map(([address, price, sqft, daysAgo], index): ValuationComparable => ({
          id: `sample-sale-${20 + index}`, address: String(address), kind: "sold", price: Number(price), soldOn: day(-Number(daysAgo)), sqft: Number(sqft), bedrooms: 2, bathrooms: 1, distanceMiles: 0.4, source: SAMPLE_SOURCE, propertyType: SAMPLE_TYPE, isIncluded: true, leftOutReason: "", adjustments: [],
        })),
      }),
    ],
  };
}
