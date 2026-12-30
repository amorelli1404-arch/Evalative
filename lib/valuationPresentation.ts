/**
 * lib/valuationPresentation.ts
 *
 * A valuation as a listing presentation. Page one is the answer: the value
 * range, the list price the agent recommends and how strong the evidence is.
 * The pages after it are how it was made: every sale with its adjustments,
 * the three list prices, the net proceeds, the market and the next steps.
 * Where the agent wrote an opening, it comes before them.
 *
 * Your client reads the paper, so on it "you" is the client. It only sets out
 * what the agent entered and chose: nothing is recommended or filled in here.
 * A paper that is not approved, or was changed since, says so in every part.
 */

import type { ReportBranding } from "./api/client";
import {
  NOT_GIVEN, countOf, emptySection, factsLine, figure, fileNameOf, money, netSection, orNotGiven, preparer, pricingSection, text, whole,
  type PresentationDocument, type PresentationMarket, type PresentationSection, type PresentationSummary, type PresentationTable, type PricedOption, type PricedSale,
} from "./listingPresentation";
import { PRICE_OPTIONS, PRICE_OPTION_KEYS } from "./listings";
import type { MarketRecord } from "./marketRecords";
import type { PresentationStatus } from "./presentedValuation";
import { REPORT_DISCLAIMER } from "./reportDocument";
import { closestFirst, comparisonText } from "./comparableSuggestions";
import { formatAsOf } from "./sourceMeta";
import { valuationMarket } from "./valuationMarket";
import { COUNTED, RATE_NAMES, adjustmentText, ratesText, unratedBy, type AdjustmentRates } from "./adjustmentRates";
import { EVIDENCE_LEVELS, adjustedPrice, asPricingComparables, evidenceOf, evidenceReason, placeInRange, totalAdjustment, usedAsking, usedSales, valueRange, type Evidence, type ValueRange } from "./valuationRange";
import type { ValuationComparable, ValuationContent, ValuationProperty } from "./valuations";

const CMA_DISCLAIMER = "This is a comparative market analysis prepared by a real estate agent. It is not an appraisal and was not made by a licensed appraiser.";

export interface ValuationPresentationInput {
  /** What was approved, or the valuation as it stands while it is a draft. */
  content: ValuationContent;
  status: PresentationStatus;
  client: { name: string; isUnnamed?: true } | null;
  branding: ReportBranding | null;
  marketRecords: readonly MarketRecord[];
  /** What was looked up around the property, and who published it. */
  lookedUp: PresentationMarket;
  lookupSource: string | null;
  /** The agent's day, YYYY-MM-DD: what "the last six months" counts back from. */
  today: string;
  generatedOn: Date;
  isSample: boolean;
  /**
   * False for a private link, unless the agent switched it on: the mortgage payoff, the commission
   * and what the client is left with are then not in the document at all.
   */
  hasNetProceeds?: boolean;
}

const dayText = (day: string | null): string => (day === null ? NOT_GIVEN : formatAsOf(day) ?? NOT_GIVEN);
const signedMoney = (value: number): string => (value === 0 ? "None" : `${value > 0 ? "+" : "\u2212"}${money(Math.abs(value))}`);
const roomsText = ({ bedrooms, bathrooms }: ValuationComparable): string => (bedrooms === null && bathrooms === null ? NOT_GIVEN : `${orNotGiven(bedrooms, String)} / ${orNotGiven(bathrooms, String)}`);
const milesText = (miles: number): string => (miles < 0.1 ? "under 0.1 mi" : `${miles.toFixed(1)} mi`);

const isRecommended = (content: ValuationContent, key: string): boolean => content.recommended === key;

function summaryOf(content: ValuationContent, { low, midpoint, high, count }: ValueRange, evidence: Evidence): PresentationSummary {
  const recommended = content.recommended === null ? null : content.prices[content.recommended];
  return {
    low, midpoint, high, saleCount: count,
    prices: PRICE_OPTION_KEYS.flatMap((key) => { const price = content.prices[key]; return price === null ? [] : [{ label: PRICE_OPTIONS[key], price, isRecommended: isRecommended(content, key) }]; }),
    recommendedPlace: recommended === null ? null : placeInRange(recommended, { low, high }),
    evidence: EVIDENCE_LEVELS[evidence.level],
    evidenceReason: evidenceReason(evidence),
  };
}

/** With how far away it is, where that is known. */
const placeText = ({ address, distanceMiles }: ValuationComparable): string => (distanceMiles === null ? address : `${address}, ${milesText(distanceMiles)} away`);

const saleRow = (sale: ValuationComparable): string[] => [
  placeText(sale), dayText(sale.soldOn), orNotGiven(sale.sqft, whole), roomsText(sale), money(sale.price), signedMoney(totalAdjustment(sale)), money(adjustedPrice(sale)),
];

function adjustmentsTable(sales: readonly ValuationComparable[], { property, rates }: ValuationContent): PresentationTable[] {
  if (sales.every(({ adjustments }) => adjustments.length === 0)) return [];
  const isUnknown = (sale: ValuationComparable): boolean => COUNTED.some((key) => unratedBy(key, [sale], property, rates).length > 0);
  // Every sale has its line, so one without adjustments is not taken for one that was forgotten.
  const rows = sales.flatMap((sale) => (sale.adjustments.length === 0 ? [[sale.address, isUnknown(sale) ? "Not adjusted, a figure is missing" : "No adjustment needed", "None"]] : sale.adjustments.map((entry) => [sale.address, adjustmentText(entry), signedMoney(entry.amount)])));
  return [{ caption: "What was adjusted, and why", columns: [text("Address"), text("Reason"), figure("Adjustment")], rows }];
}

/** What the rates are, when at least one of the sales on the page was adjusted by one. */
function ratesNote(sales: readonly ValuationComparable[], property: ValuationProperty, rates: AdjustmentRates | undefined): string[] {
  const rated = sales.flatMap(({ adjustments }) => adjustments.filter(({ rate }) => rate !== undefined));
  if (rates === undefined || rated.length === 0) return [];
  const unknown = COUNTED.map((key) => ({ name: RATE_NAMES[key], homes: unratedBy(key, sales, property, rates) })).filter(({ homes }) => homes.length > 0);
  return [
    `Your agent used one rate for each kind of difference: ${ratesText(rates)}.${rated.some(({ exception }) => exception !== undefined) ? " Where an amount differs, the reason is beside it." : ""}`,
    ...unknown.map(({ name, homes }) => `The rate for ${name} was not used for ${homes.map(({ address }) => address).join(", ")}, because a figure is missing.`),
  ];
}

/** The agent's own words before the figures. A section like any other, so older links and the client's page show it too. */
const openingSection = (opening: string | undefined): PresentationSection[] =>
  opening === undefined ? [] : [{ ...emptySection(1, "From your agent"), lines: opening.split("\n").map((line) => line.trim()).filter((line) => line !== "") }];

function salesSection(sales: readonly ValuationComparable[], leftOutCount: number, content: ValuationContent, day: string): PresentationSection {
  return {
    ...emptySection(1, "Comparable homes that sold"),
    lines: ["The sale closest to your home is first, by its size, rooms, sale date and what else is known of it."],
    tables: [
      { caption: "Each sale before and after adjustments", columns: [text("Address"), text("Sold on"), figure("Sq ft"), figure("Bed / bath"), figure("Sold for"), figure("Adjustments"), figure("Adjusted price")], rows: sales.map(saleRow) },
      { caption: "How each sale compares with your home", columns: [text("Address"), text("Beside your home")], rows: sales.map((sale) => [sale.address, comparisonText(sale, content.property, day)]) },
      ...adjustmentsTable(sales, content),
    ],
    notes: [
      ...(sales.every(({ adjustments }) => adjustments.length === 0) ? ["Your agent did not adjust any of these prices."] : []),
      "An adjustment allows for a difference between a sold home and yours. It is added where the sold home lacks something yours has, and taken off where it has something yours does not. The amounts are your agent's judgment.",
      ...ratesNote(sales, content.property, content.rates),
      ...(leftOutCount > 0 ? [`Your agent looked at ${countOf(leftOutCount, "other home", "other homes")} and left ${leftOutCount === 1 ? "it" : "them"} out of the range.`] : []),
    ],
  };
}

function evidenceSection({ rules, level }: Evidence): PresentationSection {
  return {
    ...emptySection(2, "How strong the evidence is"),
    lines: [`The evidence is rated ${EVIDENCE_LEVELS[level]}. The rating is the lowest of the five below. Anything under Moderate is Limited.`],
    tables: [{
      caption: "How the evidence is rated",
      columns: [text("Rule"), text("This analysis"), text("Strong"), text("Moderate"), text("Rating")],
      rows: rules.map((rule) => [rule.label, rule.found, rule.strong, rule.moderate, EVIDENCE_LEVELS[rule.level]]),
    }],
  };
}

/** The three prices under the names the paper uses for them, the recommended one marked. */
const optionsOf = (content: ValuationContent): PricedOption[] =>
  PRICE_OPTION_KEYS.flatMap((key) => { const price = content.prices[key]; return price === null ? [] : [{ label: `${PRICE_OPTIONS[key]}${isRecommended(content, key) ? " (recommended)" : ""}`, price }]; });

function priceNotesTable({ prices, priceNotes = {} }: ValuationContent): PresentationTable[] {
  const rows = PRICE_OPTION_KEYS.flatMap((key) => { const [price, note] = [prices[key], priceNotes[key]]; return price === null || note === undefined ? [] : [[`${PRICE_OPTIONS[key]}, ${money(price)}`, note]]; });
  return rows.length === 0 ? [] : [{ caption: "Why each price", columns: [text("Option"), text("Your agent's reason")], rows }];
}

function pricesSection(sale: PricedSale, options: readonly PricedOption[], content: ValuationContent): PresentationSection {
  const section = pricingSection(sale, options);
  return { ...section, number: 3, title: "Three list prices", tables: [...section.tables, ...priceNotesTable(content)], notes: ["The comparable homes are the sales above at their adjusted prices. Their median price is the midpoint of the value range."] };
}

function competitionTable(asking: readonly ValuationComparable[]): PresentationTable[] {
  if (asking.length === 0) return [];
  return [{
    caption: "Homes for sale, with their asking prices",
    columns: [text("Address"), figure("Asking"), figure("Sq ft"), figure("Bed / bath")],
    rows: asking.map((home) => [placeText(home), money(home.price), orNotGiven(home.sqft, whole), roomsText(home)]),
  }];
}

const nextStepsSection = (steps: readonly string[]): PresentationSection => ({
  ...emptySection(6, "Next steps"),
  ...(steps.length === 0 ? { lines: ["Your agent will go through the next steps with you."] } : { steps: [...steps] }),
});

const MARK_LABELS = { draft: "Draft", outdated: "Out of date" } as const;

function markOf(status: PresentationStatus): PresentationDocument["mark"] {
  if (status.kind === "approved") return undefined;
  const label = MARK_LABELS[status.kind];
  if (status.kind === "draft") return { label, text: "DRAFT: the agent has not approved this valuation. The figures can still change." };
  return { label, text: `OUT OF DATE: approved on ${dayText(status.on)}, and the valuation was changed after that. Ask your agent for the new one.` };
}

const approvalText = (status: PresentationStatus): string => (status.kind === "draft" ? "Not approved yet." : `Analysis approved ${dayText(status.on)}.`);

/** Each place the homes come from, with how many and, for sales, the days they sold between. */
function sourcesOf(homes: readonly ValuationComparable[], one: string, many: string): string[] {
  const names = Array.from(new Set(homes.map(({ source }) => source)));
  return names.map((name) => {
    const from = homes.filter(({ source }) => source === name);
    const days = from.flatMap(({ soldOn }) => (soldOn === null ? [] : [soldOn])).sort();
    const sold = days.length === 0 ? "" : days[0] === days[days.length - 1] ? `, sold ${dayText(days[0])}` : `, sold ${dayText(days[0])} to ${dayText(days[days.length - 1])}`;
    const undated = from.filter(({ kind, soldOn }) => kind === "sold" && soldOn === null).length;
    return `${countOf(from.length, one, many)}: ${name || "entered by your agent, source not named"}${sold}${undated === 0 ? "" : `, ${undated} without a sale date`}.`;
  });
}

function valuationSources({ content, status, hasNetProceeds = true }: ValuationPresentationInput, marketSources: readonly string[]): string[] {
  return [
    ...sourcesOf(usedSales(content), "home that sold", "homes that sold"),
    ...sourcesOf(usedAsking(content), "home for sale", "homes for sale"),
    ...marketSources,
    // A saved property may have come from a lookup, so the paper does not say the agent typed it.
    ...(content.propertyId === null ? [] : ["Property details: your agent's saved record of the property and your agent's own entries."]),
    `${content.propertyId === null ? "Property details, adjustments" : "Adjustments"}${hasNetProceeds ? ", list prices and costs" : " and list prices"}: entered by your agent. ${approvalText(status)}`,
  ];
}

const factsOf = ({ property }: ValuationContent): string =>
  [property.propertyType ?? "", factsLine({ title: property.address, locality: property.locality, livingAreaSqft: property.sqft, bedrooms: property.bedrooms, bathrooms: property.bathrooms }), property.yearBuilt === null ? "" : `built ${property.yearBuilt}`].filter(Boolean).join(", ");

const FILE_KINDS = { approved: "listing-presentation", draft: "draft-listing-presentation", outdated: "out-of-date-listing-presentation" } as const;

/** `day` is what the sale dates count back from: the day of the approval, so the order of an approved paper stays. */
function sectionsOf(content: ValuationContent, evidence: Evidence, market: PresentationSection, { hasNetProceeds, day }: { hasNetProceeds: boolean; day: string }): PresentationSection[] {
  const sales = closestFirst(usedSales(content), content.property, day);
  const asking = usedAsking(content);
  const options = optionsOf(content);
  const sale: PricedSale = { listing: { prices: content.prices, listPrice: null, costs: content.costs }, property: { livingAreaSqft: content.property.sqft }, comparables: asPricingComparables(sales) };
  const sections = [
    ...openingSection(content.opening),
    salesSection(sales, content.comparables.filter(({ isIncluded }) => !isIncluded).length, content, day),
    evidenceSection(evidence),
    pricesSection(sale, options, content),
    ...(hasNetProceeds ? [netSection(sale, options)] : []),
    { ...market, tables: competitionTable(asking), notes: [...market.notes, ...(asking.length === 0 ? [] : ["Asking prices are not sale prices, and they are not part of the value range."])] },
    nextStepsSection(content.nextSteps),
  ];
  return sections.map((section, index) => ({ ...section, number: index + 1 }));
}

/** Null without a value range: there is nothing to show a client then. */
export function buildValuationPresentation(input: ValuationPresentationInput): PresentationDocument | null {
  const { content, status, client, branding, generatedOn, isSample } = input;
  const { property } = content;
  const result = valueRange(content);
  const approvedOn = status.kind === "draft" ? null : status.on;
  const evidence = evidenceOf({ ...content, approvedOn }, input.today);
  if (result.status !== "ok" || evidence === null) return null;
  const market = valuationMarket({ number: 5, property, records: input.marketRecords, lookedUp: input.lookedUp, lookupSource: input.lookupSource, today: input.today });
  return {
    mark: markOf(status),
    summary: summaryOf(content, result.range, evidence),
    fileName: fileNameOf(property.address, generatedOn, isSample, FILE_KINDS[status.kind]),
    agencyName: branding?.agency_name || null,
    preparedOn: generatedOn.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }),
    isSample,
    address: property.address,
    locality: property.locality,
    facts: factsOf(content),
    preparedFor: client === null || client.isUnnamed || client.name === "" ? null : client.name,
    ...preparer(branding, content.agent),
    sections: sectionsOf(content, evidence, market.section, { hasNetProceeds: input.hasNetProceeds ?? true, day: approvedOn ?? input.today }),
    sources: valuationSources(input, market.sources),
    disclaimer: `${CMA_DISCLAIMER} ${REPORT_DISCLAIMER}`,
    gaps: [],
  };
}

/** The copy behind a private link: what the client reads, without the notes that are for the agent. */
export function buildClientCopy(input: ValuationPresentationInput): PresentationDocument | null {
  const document = buildValuationPresentation({ ...input, hasNetProceeds: input.hasNetProceeds ?? false });
  if (document === null) return null;
  return { ...document, gaps: [], sections: document.sections.map((section) => ({ ...section, screenNote: null })) };
}
