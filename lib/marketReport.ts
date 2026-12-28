/**
 * lib/marketReport.ts
 *
 * The market report of one area on one page, for an agent to hand out: the
 * medians of the agency's own imported sales, what came in with the last
 * file, and the latest sales. It says how many sales are behind each figure
 * and where they come from. Homes for sale are only counted, never named:
 * they may be other brokers' listings.
 */

import type { ReportBranding } from "./api/client";
import { countOf, emptySection, figure, fileNameOf, money, preparer, text, type PresentationDocument, type PresentationSection } from "./listingPresentation";
import { marketChanges } from "./marketChanges";
import { MIN_SAMPLE, areaKey, listPriceFigures, listedSince, salesIn, sampleText, type MarketPeriod, type MarketRecord } from "./marketRecords";
import { marketSnapshot } from "./marketSnapshot";
import { REPORT_DISCLAIMER } from "./reportDocument";
import { formatAsOf } from "./sourceMeta";
import { ownRows, ownSources } from "./valuationMarket";

export const MARKET_REPORT_TITLE = "Market report";
const SAMPLE_BANNER = "SAMPLE DATA: the area and every sale here are made up.";
/** As many as fit on the page with everything else, and next to a full list of medians. */
const LATEST_SALES = 6;
const LATEST_SALES_WHEN_FULL = 4;
const FULL_MEDIANS = 4;

export interface MarketReportInput {
  area: string;
  months: MarketPeriod;
  records: readonly MarketRecord[];
  branding: ReportBranding | null;
  generatedOn: Date;
  /** YYYY-MM-DD */
  today: string;
  isSample: boolean;
}

type Row = PresentationSection["rows"][number];
const percent = (value: number): string => `${value.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
const dayText = (day: string | null): string => formatAsOf(day) ?? "Not given";

/** Only where the files have the columns for it. */
function listPriceRows({ area, months, records, today }: MarketReportInput): Row[] {
  const { saleToList, priceCuts } = listPriceFigures(records, area, months, today);
  return [
    ...(saleToList.value === null ? [] : [{ label: "Sold price against the last list price", value: percent(saleToList.value), note: `Median. ${sampleText(saleToList)}.` }]),
    ...(priceCuts.value === null ? [] : [{ label: "Sold after a price reduction", value: `${priceCuts.cut} of ${priceCuts.count}`, note: `${sampleText(priceCuts)}.` }]),
  ];
}

function mediansSection(input: MarketReportInput): PresentationSection {
  const { area, months, records, today } = input;
  const rows = [...ownRows(marketSnapshot(records, area, months, today)), ...listPriceRows(input)];
  return {
    ...emptySection(1, `Homes sold in the last ${months} months`),
    lines: rows.length === 0 ? [`There are too few sales on file for a median. It takes ${MIN_SAMPLE}.`] : [],
    rows,
    notes: rows.length === 0 ? [] : ["A median is the middle one: half of the sales are above it and half below."],
  };
}

/**
 * What happened since the file before the last one with this area in it. A
 * file can also bring older history: a sale or a listing from before that day
 * is not called new. Null when there is no earlier file, or nothing new.
 */
function changesSection({ area, records, today }: MarketReportInput): PresentationSection | null {
  const changes = marketChanges(records.filter((record) => areaKey(record.area) === areaKey(area)), null, today);
  if (changes === null || changes.previousFile === null) return null;
  const { priceChanges, file, previousFile } = changes;
  const since = previousFile.importedOn;
  const sales = changes.sales.filter(({ soldOn }) => (soldOn ?? "") >= since);
  const listings = changes.listings.filter((home) => home.daysOnMarket !== null && listedSince(home) >= since);
  if (sales.length + listings.length + priceChanges.length === 0) return null;
  const up = priceChanges.filter(({ price, previousPrice }) => price > previousPrice).length;
  const counts = [countOf(sales.length, "new sale", "new sales"), countOf(listings.length, "home newly for sale", "homes newly for sale"), `${countOf(priceChanges.length, "price change", "price changes")}${priceChanges.length === 0 ? "" : ` (${up} up, ${priceChanges.length - up} down)`}`];
  return { ...emptySection(2, `New since ${dayText(since)}`), lines: [`${counts.join(", ")}, from the records of ${dayText(file.importedOn)}.`] };
}

function salesSection({ area, months, records, today }: MarketReportInput, number: number, shown: number): PresentationSection {
  const sales = salesIn(records, area, months, today).sort((a, b) => (b.soldOn ?? "").localeCompare(a.soldOn ?? ""));
  const table = {
    caption: sales.length > shown ? `The last ${shown} of ${sales.length} sales` : countOf(sales.length, "sale", "sales"),
    columns: [text("Address"), text("Sold on"), figure("Sold for"), figure("Size"), figure("Days on market")],
    rows: sales.slice(0, shown).map(({ address, soldOn, price, sqft, daysOnMarket }) => [
      address, dayText(soldOn), money(price), sqft === null ? "Not given" : `${sqft.toLocaleString("en-US")} sq ft`, daysOnMarket === null ? "Not given" : String(daysOnMarket),
    ]),
  };
  return { ...emptySection(number, "Latest sales"), ...(sales.length === 0 ? { lines: ["No sales on file in this period."] } : { tables: [table] }) };
}

export function buildMarketReport(input: MarketReportInput): PresentationDocument {
  const { area, months, records, branding, generatedOn, today, isSample } = input;
  const [medians, changes] = [mediansSection(input), changesSection(input)];
  const shownSales = medians.rows.length >= FULL_MEDIANS ? LATEST_SALES_WHEN_FULL : LATEST_SALES;
  return {
    title: MARKET_REPORT_TITLE,
    sampleBanner: SAMPLE_BANNER,
    fileName: fileNameOf(area, generatedOn, isSample, "market-report"),
    agencyName: branding?.agency_name || null,
    preparedOn: generatedOn.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }),
    isSample,
    address: area,
    locality: "",
    facts: "",
    preparedFor: null,
    ...preparer(branding, ""),
    sections: [medians, ...(changes === null ? [] : [changes]), salesSection(input, changes === null ? 2 : 3, shownSales)],
    sources: ownSources(marketSnapshot(records, area, months, today)),
    disclaimer: REPORT_DISCLAIMER,
    gaps: [],
  };
}
