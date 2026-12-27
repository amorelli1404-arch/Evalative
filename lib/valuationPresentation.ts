/**
 * lib/valuationPresentation.ts
 *
 * An approved valuation as a listing presentation: the value range, the sales
 * it is made of with every adjustment and its reason, how strong the evidence
 * is, the three list prices and the net proceeds at each. It prints on the
 * same paper as the presentation of a listing (lib/listingPresentation.ts).
 *
 * Your client reads the paper, so on it "you" is the client. It only sets out
 * what the agent entered and approved: nothing is recommended or filled in.
 */

import type { ReportBranding } from "./api/client";
import {
  NOT_GIVEN, countOf, emptySection, factsLine, figure, fileNameOf, money, netSection, orNotGiven, preparer, pricedOptions, pricingSection, text, whole,
  type PresentationDocument, type PresentationSection, type PresentationTable, type PricedSale,
} from "./listingPresentation";
import { REPORT_DISCLAIMER } from "./reportDocument";
import { formatAsOf } from "./sourceMeta";
import { EVIDENCE_LEVELS, adjustedPrice, asPricingComparables, evidenceOf, totalAdjustment, usedAsking, usedSales, valueRange, type Evidence, type ValueRange } from "./valuationRange";
import type { Valuation, ValuationComparable } from "./valuations";

const CMA_DISCLAIMER = "This is a comparative market analysis prepared by a real estate agent. It is not an appraisal and was not made by a licensed appraiser.";

export interface ValuationPresentationInput {
  valuation: Valuation;
  client: { name: string; isUnnamed?: true } | null;
  branding: ReportBranding | null;
  generatedOn: Date;
  isSample: boolean;
}

const dayText = (day: string | null): string => (day === null ? NOT_GIVEN : formatAsOf(day) ?? NOT_GIVEN);
const signedMoney = (value: number): string => (value === 0 ? "None" : `${value > 0 ? "+" : "\u2212"}${money(Math.abs(value))}`);
const roomsText = ({ bedrooms, bathrooms }: ValuationComparable): string => (bedrooms === null && bathrooms === null ? NOT_GIVEN : `${orNotGiven(bedrooms, String)} / ${orNotGiven(bathrooms, String)}`);
const milesText = (miles: number): string => (miles < 0.1 ? "Under 0.1 mi" : `${miles.toFixed(1)} mi`);

function rangeSection({ low, midpoint, high, count }: ValueRange, evidence: Evidence): PresentationSection {
  return {
    ...emptySection(1, "Estimated value range"),
    lines: [`Based on ${countOf(count, "comparable home", "comparable homes")} that sold, the estimated value of your home is between ${money(low)} and ${money(high)}.`],
    rows: [
      { label: "Lowest adjusted sale", value: money(low) },
      { label: "Midpoint", value: money(midpoint), note: "The median: half of the adjusted sales are above it and half below." },
      { label: "Highest adjusted sale", value: money(high) },
      { label: "Evidence", value: EVIDENCE_LEVELS[evidence.level], note: "How this is rated is set out under Evidence." },
    ],
  };
}

const saleRow = (sale: ValuationComparable): string[] => [
  sale.address, dayText(sale.soldOn), orNotGiven(sale.sqft, whole), roomsText(sale), orNotGiven(sale.distanceMiles, milesText), money(sale.price), signedMoney(totalAdjustment(sale)), money(adjustedPrice(sale)),
];

function adjustmentsTable(sales: readonly ValuationComparable[]): PresentationTable[] {
  const rows = sales.flatMap((sale) => sale.adjustments.map(({ amount, reason }) => [sale.address, reason, signedMoney(amount)]));
  return rows.length === 0 ? [] : [{ caption: "What was adjusted, and why", columns: [text("Address"), text("Reason"), figure("Adjustment")], rows }];
}

function salesSection(sales: readonly ValuationComparable[], leftOutCount: number): PresentationSection {
  return {
    ...emptySection(2, "Comparable homes that sold"),
    tables: [
      { caption: "Each sale before and after adjustments", columns: [text("Address"), text("Sold on"), figure("Sq ft"), figure("Bed / bath"), figure("Distance"), figure("Sold for"), figure("Adjustments"), figure("Adjusted price")], rows: sales.map(saleRow) },
      ...adjustmentsTable(sales),
    ],
    notes: [
      "An adjustment allows for a difference between a sold home and yours. It is added where the sold home lacks something yours has, and taken off where it has something yours does not. The amounts are your agent's judgment.",
      ...(leftOutCount > 0 ? [`Your agent looked at ${countOf(leftOutCount, "other home", "other homes")} and left ${leftOutCount === 1 ? "it" : "them"} out of the range.`] : []),
    ],
  };
}

function evidenceSection({ rules, level }: Evidence): PresentationSection {
  return {
    ...emptySection(3, "Evidence"),
    lines: [`The evidence is rated ${EVIDENCE_LEVELS[level]}. The rating is the lowest of the five below.`],
    tables: [{
      caption: "How the evidence is rated",
      columns: [text("Rule"), text("This analysis"), text("Strong"), text("Moderate"), text("Rating")],
      rows: rules.map((rule) => [rule.label, rule.found, rule.strong, rule.moderate, EVIDENCE_LEVELS[rule.level]]),
    }],
    notes: ["Anything below Moderate is rated Limited."],
  };
}

function pricesSection(sale: PricedSale): PresentationSection {
  return { ...pricingSection(sale, pricedOptions(sale.listing)), number: 4, title: "Three list prices", notes: ["The comparable homes are the sales above at their adjusted prices. Their median price is the midpoint of the value range."] };
}

function competitionSection(asking: readonly ValuationComparable[], number: number): PresentationSection[] {
  if (asking.length === 0) return [];
  return [{
    ...emptySection(number, "Homes for sale"),
    tables: [{
      caption: "Asking prices entered or imported by your agent",
      columns: [text("Address"), figure("Asking"), figure("Sq ft"), figure("Bed / bath"), figure("Distance")],
      rows: asking.map((home) => [home.address, money(home.price), orNotGiven(home.sqft, whole), roomsText(home), orNotGiven(home.distanceMiles, milesText)]),
    }],
    notes: ["These are asking prices, not sale prices. They are not part of the value range."],
  }];
}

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

/** Null until the valuation is approved and has a range: there is nothing to hand a client before that. */
export function buildValuationPresentation({ valuation, client, branding, generatedOn, isSample }: ValuationPresentationInput): PresentationDocument | null {
  const result = valueRange(valuation);
  const { approvedOn, property } = valuation;
  const evidence = approvedOn === null ? null : evidenceOf(valuation, approvedOn);
  if (approvedOn === null || result.status !== "ok" || evidence === null) return null;
  const sales = usedSales(valuation);
  const asking = usedAsking(valuation);
  const sale: PricedSale = { listing: { prices: valuation.prices, listPrice: null, costs: valuation.costs }, property: { livingAreaSqft: property.sqft }, comparables: asPricingComparables(sales) };
  const leftOutCount = valuation.comparables.filter(({ isIncluded }) => !isIncluded).length;
  const competition = competitionSection(asking, 6);
  return {
    fileName: fileNameOf(property.address, generatedOn, isSample),
    agencyName: branding?.agency_name || null,
    preparedOn: generatedOn.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }),
    isSample,
    address: property.address,
    locality: property.locality,
    facts: [factsLine({ title: property.address, locality: property.locality, livingAreaSqft: property.sqft, bedrooms: property.bedrooms, bathrooms: property.bathrooms }), property.yearBuilt === null ? "" : `built ${property.yearBuilt}`].filter(Boolean).join(", "),
    preparedFor: client === null || client.isUnnamed || client.name === "" ? null : client.name,
    ...preparer(branding, valuation.agent),
    sections: [
      rangeSection(result.range, evidence),
      salesSection(sales, leftOutCount),
      evidenceSection(evidence),
      pricesSection(sale),
      { ...netSection(sale, pricedOptions(sale.listing)), number: 5 },
      ...competition,
    ],
    sources: [
      ...sourcesOf(sales, "home that sold", "homes that sold"),
      ...sourcesOf(asking, "home for sale", "homes for sale"),
      // A saved property may have come from a lookup, so the paper does not say the agent typed it.
      ...(valuation.propertyId === null ? [] : ["Property details: your agent's saved record of the property and your agent's own entries."]),
      `${valuation.propertyId === null ? "Property details, adjustments" : "Adjustments"}, list prices and costs: entered by your agent. Analysis approved ${dayText(approvedOn)}.`,
    ],
    disclaimer: `${CMA_DISCLAIMER} ${REPORT_DISCLAIMER}`,
    gaps: [],
  };
}
