/**
 * lib/appointmentBriefMarket.ts
 *
 * What the agency's imported files say around the home of an appointment, for
 * the brief (lib/appointmentBrief.ts): the closest recent sales while there is
 * no value range, the similar homes for sale, how long similar ones took to
 * sell, and the medians of the area. The files are not the whole market, and
 * every table says where its homes come from and from which day.
 */

import type { AppointmentHome } from "./appointmentPrep";
import { MATCH_RULE, suggestComparables } from "./comparableSuggestions";
import { daysText } from "./daysText";
import { NOT_GIVEN, emptySection, figure, money, orNotGiven, text, whole, type PresentationSection, type PresentationTable } from "./listingPresentation";
import { MIN_SAMPLE, homeAreaOf, sampleText, type MarketRecord } from "./marketRecords";
import { readPropertyType } from "./propertyTypes";
import { CONFIRMED_DAYS, SIMILAR_RULE, competingHomes, missingFacts, similarDays, type CompetingHome } from "./similarHomes";
import { formatAsOf } from "./sourceMeta";
import { valuationMarket, type ValuationMarket } from "./valuationMarket";

/** As many as an agent can talk through at the table. */
const SHOWN_SALES = 6;
const SHOWN_FOR_SALE = 8;
/** The figures that were looked up from a data provider stay out: this is what the agency's own files say. */
const NOT_LOOKED_UP = { inventoryLevel: null, mortgageRate: null, statePrices: null, report: null } as const;

export const NO_AREA = "The home has no city or ZIP code on file, so nothing near it can be found.";
export const dayText = (day: string | null): string => formatAsOf(day) ?? NOT_GIVEN;
const sourceText = (source: string): string => source || "Not named";

/** The sales the valuation page would suggest, the closest first. */
export function closestSalesSection(home: AppointmentHome, records: readonly MarketRecord[], today: string): PresentationSection {
  const section = emptySection(0, "Closest recent sales");
  const why = "There is no value range yet. It takes three sales that you chose and adjusted in a valuation.";
  if (homeAreaOf(home) === null) return { ...section, lines: [why, NO_AREA] };
  const { title: address, locality, sqft, bedrooms, bathrooms, yearBuilt } = home;
  const propertyType = readPropertyType(home.propertyType);
  const property = { address, locality, sqft, bedrooms, bathrooms, yearBuilt, ...(propertyType !== null && { propertyType }) };
  const { sales, matchCount, noSales } = suggestComparables({ valuation: { property, comparables: [] }, marketRecords: records, lookedUp: [], lookupSource: "", today });
  if (sales.length === 0) return { ...section, lines: [why, ...(noSales === null ? [] : [noSales])] };
  return {
    ...section,
    lines: [why],
    tables: [{
      caption: matchCount > SHOWN_SALES ? `The ${SHOWN_SALES} closest of ${matchCount} sales that match` : "Sales that match, the closest first",
      columns: [text("Address"), text("Sold on"), figure("Sold for"), text("Source"), text("Why it matches")],
      rows: sales.slice(0, SHOWN_SALES).map(({ home: sale, why: reason, missing }) => [
        sale.address, dayText(sale.soldOn), money(sale.price), sourceText(sale.source), `${reason}.${missing.length === 0 ? "" : ` Not compared: ${missing.join(", ")}.`}`,
      ]),
    }],
    notes: ["These are sold prices without any adjustment. They are not a value.", MATCH_RULE],
  };
}

const roomsText = ({ bedrooms, bathrooms }: MarketRecord): string => (bedrooms === undefined && bathrooms === undefined ? NOT_GIVEN : `${orNotGiven(bedrooms ?? null, String)} / ${orNotGiven(bathrooms ?? null, String)}`);

/** Days on market are as of the file they came in with, which can be older than the last file that named the home. */
const listedText = ({ daysOnMarket, importedOn }: MarketRecord): string => (daysOnMarket === null ? NOT_GIVEN : `${daysText(daysOnMarket)} on ${dayText(importedOn)}`);

function forSaleTable(current: readonly CompetingHome[]): PresentationTable {
  return {
    caption: current.length > SHOWN_FOR_SALE ? `The ${SHOWN_FOR_SALE} lowest priced of ${current.length} similar homes for sale` : "Similar homes for sale, the lowest price first",
    columns: [text("Address"), figure("Asking"), figure("Sq ft"), figure("Bed / bath"), figure("Asked before"), text("Days on market"), text("Source and last day on file")],
    rows: current.slice(0, SHOWN_FOR_SALE).map(({ record, asOf, cut }) => [
      record.address, money(record.price), orNotGiven(record.sqft, whole), roomsText(record), cut === null ? "No cut on file" : money(cut.from), listedText(record), `${sourceText(record.source)}, ${dayText(asOf)}`,
    ]),
  };
}

function sellingTime(home: AppointmentHome, records: readonly MarketRecord[], today: string): Pick<PresentationSection, "rows" | "notes"> {
  const days = similarDays(records, home, today);
  if (days === null) return { rows: [], notes: [] };
  const { figure: median, leftOut, sources } = days;
  const from = sources.filter((source) => source !== "").join(", ");
  const note = median.count === 0 ? "No similar sale of the last 12 months has its size and days in your files." : `${sampleText(median)}${from === "" ? "" : `. Source: ${from}`}.`;
  const tooFew = median.value === null && median.count > 0 ? ` A median takes ${MIN_SAMPLE}.` : "";
  return {
    rows: [{ label: "Similar homes that sold, median days on market", value: median.value === null ? "Too few to say" : daysText(median.value), note: `${note}${tooFew}` }],
    notes: leftOut === 0 ? [] : [`${leftOut} similar ${leftOut === 1 ? "sale is" : "sales are"} not counted, because the size or the days on market are not in the file.`],
  };
}

export function similarHomesSection(home: AppointmentHome, records: readonly MarketRecord[], today: string): PresentationSection {
  const section = emptySection(0, "Similar homes nearby");
  if (homeAreaOf(home) === null) return { ...section, lines: [NO_AREA] };
  const { rows, notes } = sellingTime(home, records, today);
  const homes = competingHomes(records, home, today);
  if (homes === null) return { ...section, lines: [`Similar homes for sale cannot be found without the home's ${missingFacts(home).join(" and ")}.`], rows, notes };
  const { current, unconfirmed } = homes;
  return {
    ...section,
    lines: current.length > 0 ? [] : [`No similar home was for sale in the files you imported in the last ${CONFIRMED_DAYS} days. There may be some that your files do not have.`],
    rows,
    tables: current.length === 0 ? [] : [forSaleTable(current)],
    notes: [
      ...(current.length === 0 ? [] : ["Asking prices are not sale prices. These are the homes in your files, not every home for sale."]),
      ...(unconfirmed.length === 0 ? [] : [`${unconfirmed.length} more ${unconfirmed.length === 1 ? "was" : "were"} for sale in older files and may be gone by now.`]),
      SIMILAR_RULE,
      ...notes,
    ],
  };
}

/** The client's paper says "your agent"; this one is read by the agent. */
const forAgency = (line: string): string => line.replace(/\byour agent\b/g, "your agency");

/** The medians a client is shown with a valuation, from the same function. */
export function areaMarket(home: AppointmentHome, records: readonly MarketRecord[], today: string): ValuationMarket {
  const { section, sources } = valuationMarket({ number: 0, property: { address: home.title, locality: home.locality }, records, lookedUp: NOT_LOOKED_UP, lookupSource: null, today });
  return { section: { ...section, title: "Sold prices in the area" }, sources: sources.map(forAgency) };
}
