/**
 * lib/listingPresentation.ts
 *
 * The listing presentation as a document: what an agent hands a seller. It
 * is built from what the listing holds and what was looked up around the
 * property, and only sets those figures side by side. No price and no
 * commission is recommended, and what is missing is said, never filled in.
 * A property that was valued is presented from its valuation instead
 * (lib/valuationPresentation.ts), which prints on the same paper.
 *
 * The seller reads the paper, so on it "you" is the seller. The listing's
 * notes, the client's contact details and next steps never reach this file's
 * output. Market figures are about homes, prices and rates, never about the
 * people who live in an area.
 */

import type { MortgageRateSnapshot, PriceTrend, ReportBranding, ValuationReport } from "./api/client";
import { formatChartValue, formatPercent, formatSignedPercent } from "./chartScale";
import { PRICE_OPTIONS, PRICE_OPTION_KEYS, type Listing, type TypicalDays } from "./listings";
import { formatMonthName } from "./marketHistory";
import { MARKET_RULES } from "./marketInterpretation";
import { missingCosts, netSheet, type NetSheet } from "./netSheet";
import { comparablePriceNote, comparePrice, median, type PricingComparable } from "./pricingStrategy";
import { REPORT_DISCLAIMER } from "./reportDocument";
import { brandingLines } from "./reportPersonalisation";
import { formatAsOf } from "./sourceMeta";

export const PRESENTATION_TITLE = "Listing presentation";
export const PRESENTATION_SAMPLE_BANNER = "SAMPLE DATA: the property, the client and every figure here are made up. This is not a real listing.";

export interface PresentationTable {
  caption: string;
  columns: { label: string; isNumeric: boolean }[];
  /** The first cell of a row names it. */
  rows: string[][];
  /** The last rows are the result of the ones above. */
  resultRows?: number;
}

export interface PresentationSection {
  number: number;
  title: string;
  lines: string[];
  rows: { label: string; value: string; note?: string }[];
  tables: PresentationTable[];
  notes: string[];
  /** What happens next, in order. */
  steps?: string[];
  /** For the agent, on screen only: what the section is still waiting for. */
  screenNote: string | null;
}

/** Page one: what the valuation comes to, before how it was made. */
export interface PresentationSummary {
  low: number;
  midpoint: number;
  high: number;
  saleCount: number;
  /** The three list prices, with the one the agent recommends marked. */
  prices: { label: string; price: number; isRecommended: boolean }[];
  /** Where the recommended price stands beside the range; null when none is recommended. */
  recommendedPlace: string | null;
  evidence: string;
  evidenceReason: string;
}

export interface PresentationDocument {
  /** On a paper that is not to be relied on: a word for every section and a line for the top. */
  mark?: { label: string; text: string };
  summary?: PresentationSummary;
  /** What the paper is called; a listing presentation unless it says otherwise. */
  title?: string;
  /** The line over a made-up document, in place of the usual one. */
  sampleBanner?: string;
  fileName: string;
  agencyName: string | null;
  preparedOn: string;
  isSample: boolean;
  address: string;
  locality: string;
  facts: string;
  preparedFor: string | null;
  preparedBy: string[];
  website: string | null;
  /** Named when the settings name another agent as the preparer. */
  listingAgent: string | null;
  sections: PresentationSection[];
  sources: string[];
  disclaimer: string;
  /** What the agent can still add, for the screen. Never printed. */
  gaps: string[];
}

/** The figures around the property that were looked up. The types leave out everything about the people who live there. */
export interface PresentationMarket {
  inventoryLevel: "low" | "medium" | "high" | null;
  mortgageRate: MortgageRateSnapshot | null;
  statePrices: PriceTrend | null;
  report: Pick<ValuationReport, "market_conditions" | "price_trend" | "mortgage_rates"> & { location: Pick<ValuationReport["location"], "metro_name"> } | null;
}

/** What the pricing and the net proceeds are worked out from: a listing has it, and so does a valuation. */
export interface PricedSale {
  listing: Pick<Listing, "prices" | "listPrice" | "costs">;
  property: { livingAreaSqft: number | null };
  comparables: readonly PricingComparable[];
}

export interface PresentationInput {
  listing: Listing;
  property: { title: string; locality: string; livingAreaSqft: number | null; bedrooms: number | null; bathrooms: number | null };
  client: { name: string; isUnnamed?: true } | null;
  branding: ReportBranding | null;
  comparables: readonly PricingComparable[];
  /** Where the looked-up comparables came from; null when nothing was looked up. */
  comparablesSource: string | null;
  typical: TypicalDays | null;
  market: PresentationMarket;
  generatedOn: Date;
  isSample: boolean;
}

export const NOT_GIVEN = "Not given";
const PERCENT = 100;
const FALLBACK_RATE_SOURCE = "Freddie Mac Primary Mortgage Market Survey";

export const money = (value: number): string => formatChartValue(value, "currency");
export const whole = (value: number): string => value.toLocaleString("en-US", { maximumFractionDigits: 1 });
/** A percent as it was typed: 5, 5.5 or 5.25. */
const typedPercent = (value: number | null): string => (value === null ? "" : `${value.toLocaleString("en-US", { maximumFractionDigits: 3 })}%`);
export const orNotGiven = (value: number | null, format: (value: number) => string): string => (value === null ? NOT_GIVEN : format(value));
export const countOf = (count: number, one: string, many: string): string => `${count} ${count === 1 ? one : many}`;
export const text = (label: string) => ({ label, isNumeric: false });
export const figure = (label: string) => ({ label, isNumeric: true });
const fullStop = (line: string): string => (/[.!?]$/.test(line) ? line : `${line}.`);
/** Some sources are named with the word in front. */
const sourceName = (attribution: string): string => attribution.trim().replace(/^source:\s*/i, "").replace(/\.+$/, "");
const asOf = (date: string | null): string => {
  const shown = formatAsOf(date);
  return shown === null ? "date not reported" : `as of ${shown}`;
};

/** "4.2% above", in words so nobody reads a sign as good or bad. */
function against(percent: number | null): string {
  if (percent === null) return NOT_GIVEN;
  const shown = formatPercent(Math.abs(percent));
  if (shown === "0.0%") return "The same";
  return `${shown} ${percent > 0 ? "above" : "below"}`;
}

export const emptySection = (number: number, title: string): PresentationSection => ({ number, title, lines: [], rows: [], tables: [], notes: [], screenNote: null });

// ---------------------------------------------------------------------------
// 1 Comparable homes
// ---------------------------------------------------------------------------

function comparableSources(comparables: readonly PricingComparable[], source: string | null): string[] {
  const entered = comparables.filter((comp) => comp.source === "entered").length;
  const found = comparables.length - entered;
  return [
    ...(entered > 0 ? [`${countOf(entered, "comparable home", "comparable homes")} entered by your agent`] : []),
    ...(found > 0 && source !== null ? [`${countOf(found, "comparable home", "comparable homes")}: ${source}`] : []),
  ];
}

function comparablesSection({ comparables, comparablesSource }: PresentationInput): PresentationSection {
  const section = emptySection(1, "Comparable homes");
  if (comparables.length === 0) {
    return { ...section, lines: ["No comparable homes are included in this report."], screenNote: "No comparables yet. Add them to the listing, for example from your MLS." };
  }
  return {
    ...section,
    tables: [{
      caption: "Comparable homes and their prices",
      columns: [text("Address"), figure("Price"), text("Asking or sold"), figure("Sq ft"), figure("Price per sq ft"), figure("Days on market"), figure("Distance")],
      rows: comparables.map((comp) => [
        comp.address,
        money(comp.price),
        comp.kind === "sold" ? "Sold" : "Asking",
        orNotGiven(comp.sqft, whole),
        comp.sqft !== null && comp.sqft > 0 ? money(comp.price / comp.sqft) : NOT_GIVEN,
        orNotGiven(comp.daysOnMarket, whole),
        orNotGiven(comp.distanceMiles, (miles) => (miles < 0.1 ? "Under 0.1 mi" : `${miles.toFixed(1)} mi`)),
      ]),
    }],
    notes: [comparablePriceNote(comparables), `Source: ${comparableSources(comparables, comparablesSource).map(fullStop).join(" ")}`],
  };
}

// ---------------------------------------------------------------------------
// 2 Pricing strategy
// ---------------------------------------------------------------------------

export interface PricedOption {
  label: string;
  price: number;
}

/** The prices entered on the listing, lowest option first, and its list price where that is none of them. */
export function pricedOptions({ prices, listPrice }: PricedSale["listing"]): PricedOption[] {
  const options = PRICE_OPTION_KEYS.flatMap((key) => {
    const price = prices[key];
    return price === null ? [] : [{ label: price === listPrice ? `${PRICE_OPTIONS[key]} (current list price)` : PRICE_OPTIONS[key], price }];
  });
  return listPrice === null || options.some((option) => option.price === listPrice) ? options : [...options, { label: "Current list price", price: listPrice }];
}

export function pricingSection(input: PricedSale, options: readonly PricedOption[]): PresentationSection {
  const section = emptySection(2, "Pricing strategy");
  const decision = "The list price is your decision, made with your agent.";
  if (options.length === 0) return { ...section, lines: ["No prices have been set out yet.", decision], screenNote: "No prices yet. Enter the prices to compare on the listing." };
  const sqft = input.property.livingAreaSqft;
  const compared = options.map((option) => ({ ...option, result: comparePrice(option.price, sqft, input.comparables) }));
  const perSqft = (price: number): string => (sqft !== null && sqft > 0 ? money(price / sqft) : NOT_GIVEN);
  if (compared.every(({ result }) => result === null)) {
    return {
      ...section,
      lines: [decision],
      tables: [{ caption: "The prices to talk through", columns: [text("Option"), figure("Price"), figure("Price per sq ft")], rows: options.map(({ label, price }) => [label, money(price), perSqft(price)]) }],
      notes: ["There are no comparable homes to set these prices against."],
    };
  }
  return {
    ...section,
    lines: [decision],
    tables: [{
      caption: "Each price against the comparable homes",
      columns: [text("Option"), figure("Price"), figure("Against their median price"), figure("Price per sq ft"), figure("Against their median per sq ft"), figure("Comparables priced below")],
      rows: compared.map(({ label, price, result }) => [
        label, money(price), against(result?.versusMedianPercent ?? null), perSqft(price), against(result?.versusMedianPerSqftPercent ?? null), result === null ? NOT_GIVEN : `${result.belowCount} of ${result.count}`,
      ]),
    }],
    notes: [`The median is the middle one: half of the comparable homes are priced above it and half below. ${comparablePriceNote(input.comparables)}`],
  };
}

// ---------------------------------------------------------------------------
// 3 Estimated net proceeds
// ---------------------------------------------------------------------------

type PricedSheet = PricedOption & { sheet: NetSheet };

function netTable(sheets: readonly PricedSheet[], commissionPercent: number | null, hasOtherCosts: boolean): PresentationTable {
  const line = (label: string, read: (sheet: NetSheet) => string) => [label, ...sheets.map(({ sheet }) => read(sheet))];
  const hasShortfall = sheets.some(({ sheet }) => sheet.isShortfall);
  const results = [
    line("Estimated net to you", (sheet) => (sheet.isShortfall ? "None" : money(sheet.net))),
    ...(hasShortfall ? [line("You would owe at closing", (sheet) => (sheet.isShortfall ? money(-sheet.net) : "None"))] : []),
  ];
  return {
    caption: "What you would keep at each price",
    columns: [text("Cost"), ...sheets.map(({ label }) => figure(label))],
    rows: [
      line("If it sells for", (sheet) => money(sheet.price)),
      line("Mortgage payoff", (sheet) => money(sheet.mortgagePayoff)),
      line(`Commission (${typedPercent(commissionPercent)})`, (sheet) => money(sheet.commission)),
      line("Closing costs", (sheet) => money(sheet.closingCosts)),
      ...(hasOtherCosts ? [line("Other costs", (sheet) => money(sheet.otherCosts))] : []),
      line("Total costs", (sheet) => money(sheet.totalCosts)),
      ...results,
    ],
    resultRows: results.length,
  };
}

export function netSection({ listing }: PricedSale, options: readonly PricedOption[]): PresentationSection {
  const section = emptySection(3, "Estimated net proceeds");
  const missing = missingCosts(listing.costs);
  if (missing.length > 0) {
    return { ...section, lines: ["Net proceeds will be worked out with you once the costs are confirmed."], screenNote: `Net proceeds are not included yet. Missing: ${missing.join(", ")}.` };
  }
  const sheets = options.flatMap((option): PricedSheet[] => {
    const result = netSheet(option.price, listing.costs);
    return result.status === "ok" ? [{ ...option, sheet: result.sheet }] : [];
  });
  if (sheets.length === 0) return { ...section, lines: ["Net proceeds will be worked out with you once there is a price to work from."], screenNote: "Net proceeds are not included yet. Missing: a price." };
  const hasOtherCosts = listing.costs.otherCosts !== null;
  return {
    ...section,
    lines: sheets.filter(({ sheet }) => sheet.isShortfall).map(({ label, sheet }) => `${label}: at ${money(sheet.price)} the costs are more than the sale price, so you would owe ${money(-sheet.net)} at closing.`),
    tables: [netTable(sheets, listing.costs.commissionPercent, hasOtherCosts)],
    notes: [
      "An estimate from the costs entered by your agent, not a settlement statement. Prorated taxes, credits and payoff interest are in it only if they were entered.",
      ...(hasOtherCosts ? [] : ["No other costs, such as repairs or credits to the buyer, were entered."]),
    ],
  };
}

// ---------------------------------------------------------------------------
// 4 Market summary
// ---------------------------------------------------------------------------

type MarketRow = PresentationSection["rows"][number];
export interface Sourced {
  rows: MarketRow[];
  sources: string[];
}
const NOTHING: Sourced = { rows: [], sources: [] };

function comparableRows({ comparables, typical }: PresentationInput): MarketRow[] {
  const prices = comparables.map((comp) => comp.price);
  const middle = median(prices);
  const typicalRow: MarketRow = typical === null
    ? { label: "Typical days on market", value: "Not available" }
    : { label: "Typical days on market", value: countOf(typical.days, "day", "days"), note: fullStop(typical.kind === "entered" ? "Entered by your agent" : `The ${typical.basis}`) };
  return [
    typicalRow,
    { label: "Comparable homes", value: prices.length === 0 ? "None" : String(prices.length) },
    ...(middle === null ? [] : [
      { label: "Their median price", value: money(middle), note: comparablePriceNote(comparables) },
      { label: "Their price range", value: `${money(Math.min(...prices))} to ${money(Math.max(...prices))}` },
    ]),
  ];
}

/** The ZIP code's own month, from its publisher. */
function zipFigures(report: PresentationMarket["report"]): Sourced {
  const zip = report?.market_conditions ?? null;
  if (zip === null) return NOTHING;
  const month = formatMonthName(zip.as_of_month);
  const note = `ZIP code ${zip.zip_code}, ${month}.${zip.low_sample_warning ? " Few homes are listed here, so treat this figure with caution." : ""}`;
  const row = (label: string, value: number | null, format: (value: number) => string, extra = ""): MarketRow[] => (value === null ? [] : [{ label, value: format(value), note: `${note}${extra}` }]);
  const rows = [
    ...row("Homes for sale", zip.active_listing_count, whole),
    ...row("Median asking price", zip.median_listing_price, money, " An asking price, not a sale price."),
    ...row("Median days on market", zip.median_days_on_market, (days) => countOf(days, "day", "days")),
    ...row("Listings with a price cut", zip.price_reduced_share, (share) => formatPercent(share * PERCENT, 0)),
  ];
  return rows.length === 0 ? NOTHING : { rows, sources: [`ZIP code figures: ${sourceName(zip.attribution)}, ${month}`] };
}

/** One year of the state's index, for a property without a closer one. */
function stateChange(trend: PriceTrend | null): Sourced {
  const points = trend !== null && trend.has_sufficient_history ? trend.points : [];
  const latest = points[points.length - 1];
  const yearAgo = points[points.length - 1 - MARKET_RULES.quartersPerYear];
  if (trend === null || latest === undefined || yearAgo === undefined || yearAgo.index_value <= 0) return NOTHING;
  const change = ((latest.index_value - yearAgo.index_value) / yearAgo.index_value) * PERCENT;
  return {
    rows: [{ label: "Home prices over one year", value: formatSignedPercent(change), note: `Across ${trend.state}, ${asOf(latest.quarter_end)}. A wide measure, not this street.` }],
    sources: [`Price index: ${sourceName(trend.source)}, ${asOf(latest.quarter_end)}`],
  };
}

function priceTrend({ report, statePrices }: PresentationMarket): Sourced {
  const metro = report?.price_trend.metro ?? null;
  if (report === null || metro === null || metro.yoy_change_pct === null) return stateChange(statePrices);
  const area = metro.geography === "state" ? "the state" : report.location.metro_name ?? "the metro area";
  const date = asOf(metro.points.length > 0 ? metro.points[metro.points.length - 1].period_end : null);
  return {
    rows: [{ label: "Home prices over one year", value: formatSignedPercent(metro.yoy_change_pct), note: `Across ${area}, ${date}. A wide measure, not this street.` }],
    sources: [`Price index: ${sourceName(report.price_trend.attribution)}, ${date}`],
  };
}

/** The weekly series is preferred; the rate read with the property is its newest entry. */
function mortgageRate({ report, mortgageRate: snapshot }: PresentationMarket): Sourced {
  const series = report?.mortgage_rates ?? null;
  const rate = series?.current_rate_percent ?? snapshot?.current_rate_percent ?? null;
  if (rate === null) return NOTHING;
  const date = asOf(series === null ? snapshot?.current_as_of ?? null : series.points.length > 0 ? series.points[series.points.length - 1].week_ending : null);
  return {
    rows: [{ label: "30-year fixed mortgage rate", value: `${rate.toFixed(2)}%`, note: `National average, ${date}.` }],
    sources: [`Mortgage rate: ${series === null ? FALLBACK_RATE_SOURCE : sourceName(series.attribution)}, ${date}`],
  };
}

function inventory({ inventoryLevel }: PresentationMarket, source: string | null): Sourced {
  if (inventoryLevel === null) return NOTHING;
  return {
    rows: [{ label: "Inventory near the property", value: inventoryLevel.charAt(0).toUpperCase() + inventoryLevel.slice(1), note: "Low, medium or high, estimated from the listings near the property." }],
    sources: source === null ? [] : [`Inventory: ${source}`],
  };
}

/** What was looked up around the property; `source` is who published the listings near it. */
export const widerMarket = (market: PresentationMarket, source: string | null): Sourced[] => [inventory(market, source), zipFigures(market.report), priceTrend(market), mortgageRate(market)];

function marketSection(input: PresentationInput): PresentationSection {
  return {
    ...emptySection(4, "Market summary"),
    rows: [...comparableRows(input), ...widerMarket(input.market, input.comparablesSource).flatMap(({ rows }) => rows)],
    screenNote: input.typical === null ? "No typical days on market yet. Enter the figure from your MLS on the listing." : null,
  };
}

// ---------------------------------------------------------------------------
// The document
// ---------------------------------------------------------------------------

function sourcesOf(input: PresentationInput, options: readonly PricedOption[]): string[] {
  const { typical, comparables, comparablesSource, listing } = input;
  const hasCosts = missingCosts(listing.costs).length === 0;
  const entered = [...(options.length > 0 ? ["Prices to compare"] : []), ...(hasCosts ? ["costs of the sale"] : [])].join(" and ");
  return [
    ...comparableSources(comparables, comparablesSource),
    ...(typical === null ? [] : [`Typical days on market: ${typical.basis === "entered by the agent" ? "entered by your agent" : typical.basis}`]),
    ...widerMarket(input.market, input.comparablesSource).flatMap(({ sources }) => sources),
    ...(entered === "" ? [] : [`${entered.charAt(0).toUpperCase()}${entered.slice(1)}: entered by your agent`]),
  ].map(fullStop);
}

function gapsOf({ comparables, typical, listing }: PresentationInput, options: readonly PricedOption[]): string[] {
  const costs = missingCosts(listing.costs);
  return [
    ...(comparables.length === 0 ? ["Comparable homes"] : []),
    ...(options.length === 0 ? ["Prices to compare"] : []),
    ...(costs.length > 0 ? [`Costs of the sale: ${costs.join(", ")}`] : []),
    ...(typical === null ? ["Typical days on market"] : []),
  ];
}

export function factsLine({ bedrooms, bathrooms, livingAreaSqft }: PresentationInput["property"]): string {
  return [
    ...(bedrooms === null ? [] : [countOf(bedrooms, "bedroom", "bedrooms")]),
    ...(bathrooms === null ? [] : [countOf(bathrooms, "bathroom", "bathrooms")]),
    ...(livingAreaSqft === null ? [] : [`${whole(livingAreaSqft)} sq ft`]),
  ].join(", ");
}

/** The preparer from Settings. Another agent on the listing is named beside them, never given their phone or license. */
export function preparer(branding: ReportBranding | null, agent: string): Pick<PresentationDocument, "preparedBy" | "website" | "listingAgent"> {
  const contact = branding?.contact_name ?? "";
  const isOther = agent !== "" && contact !== "" && contact.toLowerCase() !== agent.toLowerCase();
  const named: ReportBranding | null = contact === "" && agent !== "" ? { ...branding, contact_name: agent } : branding;
  return { preparedBy: brandingLines(named), website: branding?.website ?? null, listingAgent: isOther ? agent : null };
}

export function fileNameOf(address: string, day: Date, isSample: boolean, kind = "listing-presentation"): string {
  const slug = address.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "property";
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${isSample ? "sample-" : ""}${kind}-${slug}-${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;
}

export function buildListingPresentation(input: PresentationInput): PresentationDocument {
  const { listing, property, client, branding, generatedOn, isSample } = input;
  const options = pricedOptions(listing);
  return {
    fileName: fileNameOf(property.title, generatedOn, isSample),
    agencyName: branding?.agency_name || null,
    preparedOn: generatedOn.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }),
    isSample,
    address: property.title,
    locality: property.locality,
    facts: factsLine(property),
    preparedFor: client === null || client.isUnnamed || client.name === "" ? null : client.name,
    ...preparer(branding, listing.agent),
    sections: [comparablesSection(input), pricingSection(input, options), netSection(input, options), marketSection(input)],
    sources: sourcesOf(input, options),
    disclaimer: REPORT_DISCLAIMER,
    gaps: gapsOf(input, options),
  };
}
