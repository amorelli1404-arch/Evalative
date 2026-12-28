/**
 * lib/reportExtraParts.ts
 *
 * The rental, local market and sources parts of the printed report, as the
 * rows, tables, lists and notes lib/reportDocument.ts numbers and tags.
 *
 * Nothing is calculated or fetched here: every figure arrives computed and is
 * only formatted. A figure with no source prints as "Not available", never as
 * zero. When isDemo is true no live figure, ZIP code or provider is printed,
 * whatever was passed in: the sample property has none.
 */

import type { FinancingOutput, PropertyAssumptions } from "./premiumTypes";
import type { ReportRow, ReportTable } from "./reportDocument";
import {
  ASSUMPTION_KEYS,
  ASSUMPTION_LABEL,
  formatAssumption,
  formatMetricValue,
  type AssumptionKey,
  type InputProvenance,
} from "./scenarioCompare";
import { formatAsOf, formatCalendarDate, parseCalendarDate } from "./sourceMeta";
import type { YieldMetrics } from "./workspaceAnalytics";

export const NOT_AVAILABLE = "Not available";
export const SAMPLE_SOURCE = "Sample data";
const NOT_APPLICABLE_TO_SAMPLE = "Not applicable to sample data";
const DATE_NOT_REPORTED = "date not reported";
const MINUS = "−";

export const NO_MARKET_FIGURES_NOTE = "No local market figures are available for this property, so none are shown.";
export const NO_MARKET_FIGURES_DEMO_NOTE = "The sample property has no local market figures, so none are shown.";

// ---------------------------------------------------------------------------
// Inputs
// ---------------------------------------------------------------------------

/** A live rent estimate the rent used was checked against. */
export interface ReportRentEstimate {
  monthlyRent: number;
  asOf: string | null;
  /** 0-1; null when the provider gave none. */
  confidence: number | null;
  /** (rent used - estimate) / estimate, already computed; null when it cannot be. */
  rentUsedGapPercent: number | null;
}

/** Rental comparables that advertise a rent, and the range of those rents. */
export interface ReportRentalComparables {
  count: number;
  lowRent: number | null;
  highRent: number | null;
}

export interface ReportRentalInput {
  /** Null when there is no live estimate; the rent is then reported as unchecked. */
  rentEstimate: ReportRentEstimate | null;
  /** Null when none were returned. */
  comparables: ReportRentalComparables | null;
}

/** ZIP-level listing figures. Each figure is null when the source did not report it. */
export interface ReportMarketInput {
  zipCode: string;
  /** First day of the month the figures describe, e.g. "2026-11-01". */
  asOfMonth: string;
  medianListingPrice: number | null;
  medianListingPriceYoyPct: number | null;
  activeListingCount: number | null;
  activeListingCountYoyPct: number | null;
  medianDaysOnMarket: number | null;
  medianDaysOnMarketYoyPct: number | null;
  isLowSample: boolean;
  attribution: string;
}

export type ReportSourceId = "valuation" | "comparables" | "mortgage_rate" | "rent_estimate" | "market";

/** A data source this report actually drew on. One that is absent from the list prints as not available. */
export interface ReportSourceInput {
  id: ReportSourceId;
  /** Who supplied it; null when the provider is not named. */
  provider: string | null;
  asOf: string | null;
}

export const REPORT_SOURCE_ORDER: ReportSourceId[] = ["valuation", "comparables", "mortgage_rate", "rent_estimate", "market"];

const SOURCE_COPY: Record<ReportSourceId, { name: string; supplies: string }> = {
  valuation: { name: "Computer estimate", supplies: "The estimated value and its range (part 2)" },
  comparables: { name: "Comparable listings", supplies: "The listings and the range they imply (part 4)" },
  mortgage_rate: { name: "Mortgage rate", supplies: "The market rate the mortgage rate figure is compared with" },
  rent_estimate: { name: "Rent estimate", supplies: "The estimate the monthly rent is checked against (part 6)" },
  market: { name: "Local market conditions", supplies: "ZIP-level asking price, active listings and days on market (part 8)" },
};

export interface ExtraPartBody {
  rows?: ReportRow[];
  tables?: ReportTable[];
  lists?: { title: string; items: string[] }[];
  notes?: string[];
}

// ---------------------------------------------------------------------------
// Formatting
// ---------------------------------------------------------------------------

const isNumber = (value: number | null): value is number => value !== null && Number.isFinite(value);
const monthly = (value: number | null): string => (isNumber(value) ? formatMetricValue("currencyPerMonth", value) : NOT_AVAILABLE);
const percent = (value: number | null): string => (isNumber(value) ? `${value < 0 ? MINUS : ""}${Math.abs(value).toFixed(1)}%` : NOT_AVAILABLE);

function yearlyChange(value: number | null): string {
  if (!isNumber(value)) return NOT_AVAILABLE;
  if (Math.abs(value) < 0.05) return "No change";
  return `${value < 0 ? MINUS : "+"}${Math.abs(value).toFixed(1)}%`;
}

/** "Nov 2026" for the month a date falls in; null when it cannot be read. */
function formatMonth(iso: string): string | null {
  const date = parseCalendarDate(iso);
  return date ? formatCalendarDate(date).replace(/ \d+,/, "") : null;
}

// ---------------------------------------------------------------------------
// Rental
// ---------------------------------------------------------------------------

export interface RentalPartInput {
  isDemo: boolean;
  /** With isDemo: the price, rent and loan were entered by hand; only the comparables are sample data. */
  hasOwnFigures?: boolean;
  monthlyRent: number;
  yields: YieldMetrics;
  financing: FinancingOutput;
  assumptions: PropertyAssumptions;
  rental: ReportRentalInput;
}

function gapSentence(gapPercent: number | null): string | undefined {
  if (!isNumber(gapPercent)) return undefined;
  if (Math.abs(gapPercent) < 0.05) return "The rent used matches the estimate.";
  return `The rent used is ${Math.abs(gapPercent).toFixed(1)}% ${gapPercent > 0 ? "above" : "below"} the estimate.`;
}

function rentCheckRows(isDemo: boolean, estimate: ReportRentEstimate | null): ReportRow[] {
  if (isDemo) {
    return [
      { label: "Checked against a live rent estimate", value: "No", note: "No live rent estimate without a connected property." },
      { label: "Live rent estimate", value: NOT_APPLICABLE_TO_SAMPLE },
    ];
  }
  if (estimate === null) {
    return [
      { label: "Checked against a live rent estimate", value: "No", note: "No live rent estimate is available for this property, so the rent used is unchecked." },
      { label: "Live rent estimate", value: NOT_AVAILABLE },
    ];
  }
  const asOf = `As of ${formatAsOf(estimate.asOf) ?? DATE_NOT_REPORTED}`;
  const confidence = isNumber(estimate.confidence) ? ` · ${Math.round(estimate.confidence * 100)}% confidence` : "";
  return [
    { label: "Checked against a live rent estimate", value: "Yes", note: gapSentence(estimate.rentUsedGapPercent) },
    { label: "Live rent estimate", value: monthly(estimate.monthlyRent), note: `${asOf}${confidence}.` },
  ];
}

function rentalComparableRows(isDemo: boolean, comparables: ReportRentalComparables | null): ReportRow[] {
  const label = isDemo ? "Sample comparable rentals" : "Comparable rentals";
  if (comparables === null || comparables.count <= 0) {
    return [
      { label, value: NOT_AVAILABLE, note: "No comparable rentals with an advertised rent are available for this property." },
      { label: "Advertised rent range", value: NOT_AVAILABLE },
    ];
  }
  const hasRange = isNumber(comparables.lowRent) && isNumber(comparables.highRent);
  return [
    { label, value: String(comparables.count) },
    { label: "Advertised rent range", value: hasRange ? `${monthly(comparables.lowRent)} to ${monthly(comparables.highRent)}` : NOT_AVAILABLE },
  ];
}

export function rentalPartBody(input: RentalPartInput): ExtraPartBody {
  const { isDemo, monthlyRent, yields, financing, assumptions, rental } = input;
  const comparableNote = isDemo ? "Sample comparable rentals, not real listings." : "Comparable rentals are advertised rents, not signed leases.";
  return {
    rows: [
      { label: "Monthly rent used", value: monthly(monthlyRent), note: isDemo && !input.hasOwnFigures ? "Sample data." : undefined },
      ...rentCheckRows(isDemo, rental.rentEstimate),
      { label: "Gross yield", value: percent(yields.grossYieldPercent) },
      { label: "Net yield", value: percent(yields.netYieldPercent) },
      { label: "Allowance for empty months", value: `${percent(assumptions.vacancyPercent)} of rent, ${monthly(financing.monthlyVacancyLoss)}` },
      { label: "Management allowance", value: `${percent(assumptions.managementPercent)}, ${monthly(financing.monthlyManagement)}` },
      { label: "Rented time needed to cover costs", value: percent(yields.breakEvenOccupancyPercent), note: "The share of the year the property must be rented to cover its costs." },
      ...rentalComparableRows(isDemo, rental.comparables),
    ],
    notes: ["Yields and allowances are model estimates from the rent and figures in this report.", comparableNote],
  };
}

// ---------------------------------------------------------------------------
// Local market
// ---------------------------------------------------------------------------

export function marketPartBody(isDemo: boolean, market: ReportMarketInput | null): ExtraPartBody {
  if (isDemo) return { notes: [NO_MARKET_FIGURES_DEMO_NOTE] };
  if (market === null) return { notes: [NO_MARKET_FIGURES_NOTE] };
  const month = formatMonth(market.asOfMonth) ?? DATE_NOT_REPORTED;
  const table: ReportTable = {
    caption: `Listing market in ZIP ${market.zipCode}`,
    columns: ["Measure", "Latest", "Change over a year"],
    rows: [
      ["Typical asking price", isNumber(market.medianListingPrice) ? formatMetricValue("currency", market.medianListingPrice) : NOT_AVAILABLE, yearlyChange(market.medianListingPriceYoyPct)],
      ["Active listings", isNumber(market.activeListingCount) ? Math.round(market.activeListingCount).toLocaleString("en-US") : NOT_AVAILABLE, yearlyChange(market.activeListingCountYoyPct)],
      ["Typical days on market", isNumber(market.medianDaysOnMarket) ? String(Math.round(market.medianDaysOnMarket)) : NOT_AVAILABLE, yearlyChange(market.medianDaysOnMarketYoyPct)],
    ],
  };
  const lowSample = market.isLowSample ? ["Few listings in this ZIP code, so these figures move a lot from month to month."] : [];
  return {
    rows: [
      { label: "ZIP code", value: market.zipCode },
      { label: "Figures as of", value: month },
    ],
    tables: [table],
    notes: [
      "Listing (asking) figures for the whole ZIP code. They are not completed sales and do not describe this property.",
      ...lowSample,
      `Source: ${market.attribution}`,
    ],
  };
}

// ---------------------------------------------------------------------------
// Sources
// ---------------------------------------------------------------------------

function sourceRow(id: ReportSourceId, isDemo: boolean, used: ReportSourceInput | undefined): string[] {
  const { name, supplies } = SOURCE_COPY[id];
  if (isDemo) return [name, SAMPLE_SOURCE, supplies, NOT_APPLICABLE_TO_SAMPLE];
  if (!used) return [name, NOT_AVAILABLE, "Nothing; no figure was put in its place", NOT_AVAILABLE];
  const asOf = id === "market" ? (used.asOf ? formatMonth(used.asOf) : null) : formatAsOf(used.asOf);
  const missingDate = id === "comparables" ? "Each listing's own date, in part 4" : DATE_NOT_REPORTED;
  return [name, used.provider ?? "Provider not named", supplies, asOf ?? missingDate];
}

function assumptionList(assumptions: PropertyAssumptions, provenance: Record<AssumptionKey, InputProvenance>, kind: InputProvenance): string[] {
  return ASSUMPTION_KEYS.filter((key) => provenance[key] === kind).map((key) => `${ASSUMPTION_LABEL[key]}: ${formatAssumption(key, assumptions[key])}`);
}

export interface SourcesPartInput {
  isDemo: boolean;
  hasOwnFigures?: boolean;
  sources: ReportSourceInput[];
  assumptions: PropertyAssumptions;
  provenance?: Record<AssumptionKey, InputProvenance>;
}

export function sourcesPartBody(input: SourcesPartInput): ExtraPartBody {
  const { isDemo, sources, assumptions, provenance } = input;
  const table: ReportTable = {
    caption: isDemo && !input.hasOwnFigures ? "Where the figures come from: sample data throughout" : "Where the figures come from",
    columns: ["Data", "Supplied by", "What it supplied", "As of"],
    rows: REPORT_SOURCE_ORDER.map((id) => sourceRow(id, isDemo, sources.find((source) => source.id === id))),
  };
  const own = provenance ? assumptionList(assumptions, provenance, "your assumption") : [];
  const starting = provenance ? assumptionList(assumptions, provenance, "model estimate") : [];
  const ownNote = !provenance
    ? ["This report does not record which figures were entered by hand; all of them are listed in part 11."]
    : own.length === 0
      ? ["None of the figures has been entered by hand."]
      : [];
  const sourceNote = isDemo
    ? input.hasOwnFigures
      ? "Price, rent and loan were entered by hand; the comparables and the value they imply are sample data. No live source was used."
      : "Every figure in this report is sample data. No live source was used."
    : "A source marked Not available supplied nothing to this report, and no figure was substituted for it.";
  return {
    tables: [table],
    lists: [
      { title: "Figures entered by hand", items: own },
      { title: "Starting values, not this property's data", items: starting },
    ],
    notes: [sourceNote, ...ownNote, "Yields, cash flow, projections, the risk grade and the verdict are calculated by Evalative from the figures above."],
  };
}
