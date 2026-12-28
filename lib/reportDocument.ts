/**
 * lib/reportDocument.ts
 *
 * The printed report as data. buildReportDocument takes the figures the
 * workspace already holds and lays them out as fourteen numbered parts of
 * rows, tables and notes, so a print component only has to render text.
 *
 * Nothing is calculated here -- every figure arrives already computed and is
 * only formatted. The rental, local market and sources parts are worded in
 * lib/reportExtraParts.ts. Nothing reads the clock: the generated-on date is an
 * argument. When isDemo is true the document carries a banner and every
 * part carries a tag, so no single page can be read as a real valuation.
 * This builder never fetches or posts; a demo document is for the browser's
 * print dialogue only and must not be sent to the backend PDF route.
 */

import { FIGURE_KINDS, figureKindOf } from "./figureKinds";
import { rentAndCostClause } from "./growthCopy";
import type { FinancingOutput, PropertyAssumptions } from "./premiumTypes";
import { answerInWords } from "./answerWording";
import { CLIENT_DECISIONS, forClientPaper } from "./clientWording";
import { decideRentVsBuy, decideSellVsRent, type DecisionReady } from "./decisions";
import type { AcquisitionCosts, AssessmentFactor, YieldMetrics } from "./workspaceAnalytics";
import {
  ASSUMPTION_KEYS,
  ASSUMPTION_LABEL,
  NO_FIGURE,
  SCENARIO_METRICS,
  diffScenarios,
  formatAssumption,
  formatMetricDelta,
  formatMetricValue,
  type AssumptionKey,
  type InputProvenance,
  type ScenarioOutcome,
} from "./scenarioCompare";
import type { HorizonSnapshot, RiskScenario } from "./riskScenarios";
import { formatAsOf, formatCalendarDate } from "./sourceMeta";
import {
  marketPartBody,
  rentalPartBody,
  sourcesPartBody,
  type ReportMarketInput,
  type ReportRentalInput,
  type ReportSourceInput,
} from "./reportExtraParts";

export type { ReportMarketInput, ReportRentalInput, ReportSourceInput } from "./reportExtraParts";

export type ReportSectionId =
  | "overview"
  | "valuation"
  | "confidence"
  | "comparables"
  | "financials"
  | "rental"
  | "scenarios"
  | "market"
  | "projection"
  | "risk"
  | "assumptions"
  | "decisions"
  | "sources"
  | "verdict";

export const REPORT_SECTION_TITLES: Record<ReportSectionId, string> = {
  overview: "Property overview",
  valuation: "Estimated valuation",
  confidence: "Confidence and data limitations",
  comparables: "Comparable evidence",
  financials: "Financial breakdown",
  rental: "Rental analysis",
  scenarios: "Scenario comparison",
  decisions: "Sell or rent out",
  market: "Local market conditions",
  projection: "Five- and ten-year projection",
  risk: "Risk assessment",
  assumptions: "Supporting figures",
  sources: "Sources and data freshness",
  verdict: "Final verdict",
};

export const REPORT_SECTION_ORDER: ReportSectionId[] = [
  "overview",
  "valuation",
  "confidence",
  "comparables",
  "financials",
  "rental",
  "scenarios",
  "market",
  "projection",
  "risk",
  "assumptions",
  "decisions",
  "sources",
  "verdict",
];

/** Parts whose tables are long enough to start on a fresh page. */
const NEW_PAGE_SECTIONS: ReportSectionId[] = ["confidence", "scenarios"];

export const REPORT_DISCLAIMER = "Estimate only, not an appraisal. Not financial or investment advice.";
export const REPORT_DEMO_BANNER =
  "DEMONSTRATION REPORT: sample property and sample comparables, not a real address or valuation.";
export const REPORT_STARTING_FIGURES_BANNER =
  "INCOMPLETE: the price or size below is a starting figure, not this property's data. Enter the real one before relying on the verdict.";
export const REPORT_STARTING_RENT_BANNER =
  "INCOMPLETE: no rent estimate came in for this property, and the rent below is a starting figure. Enter the real one before relying on the money figures or the verdict.";
/** Added to the banner above when the rent is a starting figure as well. */
export const REPORT_STARTING_RENT_TOO = "The rent is a starting figure too.";
export const REPORT_DEMO_TAG = "Sample data";
export const REPORT_OWN_BANNER =
  "ENTERED FIGURES: price, rent and loan were entered by hand. The comparables and estimated value are sample data, so the verdict is not a valuation of this property.";
export const REPORT_OWN_STARTING_BANNER =
  "INCOMPLETE: the price or size below is a starting figure that nobody entered. The comparables and estimated value are sample data. Enter the real figures before relying on this report.";
/** A home typed in by hand and not looked up: it has no comparables and no estimate. */
export const REPORT_ENTERED_BANNER =
  "ENTERED FIGURES: price, rent and loan were entered by hand. The address has not been looked up, so there is no estimated value and there are no comparables.";
export const REPORT_ENTERED_STARTING_BANNER =
  "INCOMPLETE: the price or size below is a starting figure that nobody entered, and there is no estimated value. Enter the real figures before relying on this report.";
export const REPORT_ENTERED_TAG = "Entered figures";
/** The two notes beside a price that nobody entered. */
export const STARTING_PRICE_NOTE = "Starting figure, not entered";
export const PRICE_FROM_VALUATION_NOTE = "Computer estimate; list price not entered";

/** What copies of the report saved earlier call these rows and notes. */
const EARLIER_WORDING: Readonly<Record<string, string>> = {
  "List price": "Asking price",
  "Estimate against list price": "Estimate against asking price",
  [PRICE_FROM_VALUATION_NOTE]: "Computer estimate; asking price not entered",
  "Comparables shown": "Similar homes shown",
  "Monthly cash flow": "Money left each month",
  "Gross yield": "Return before costs",
  "Cap rate": "Return without a loan",
  DSCR: "Mortgage covered by rent",
};

/** Whether a report says this, in today's words or in a saved copy's. */
export const isWording = (printed: string | undefined, wording: string): boolean => printed !== undefined && (printed === wording || printed === EARLIER_WORDING[wording]);

/** Why a price nobody entered gets no verdict. */
export const NO_VERDICT_REASON = "The price is still a starting figure, so a verdict would not be about this property.";
/** Still printed by saved versions from when typed-in homes stood among sample comparables. */
export const REPORT_OWN_TAG = "Entered figures, sample comparables";
/** What the paper calls a figure typed in: its reader is the client, not the person who typed it. */
const ENTERED_LABEL = "Entered by hand";
export const SAMPLE_PROPERTY_NAME = "Sample property";
const UNNAMED_PROPERTY = "Connected property";
const REPORT_BRAND = "Evalative";

export interface ReportRow {
  label: string;
  value: string;
  note?: string;
}

export interface ReportTable {
  caption: string;
  columns: string[];
  rows: string[][];
}

/** A figure on the value chart: where it sits, and the text printed for it. */
export interface ReportChartPoint {
  value: number;
  text: string;
}

/** The valuation part's one chart: the asking price against the estimate and its range. */
export interface ReportValueChart {
  estimate: ReportChartPoint;
  asking: ReportChartPoint;
  range: { low: number; high: number; text: string } | null;
  /** The whole chart as a sentence, for readers who cannot see it. */
  description: string;
}

export interface ReportSection {
  id: ReportSectionId;
  /** 1-14, the order the parts print in. */
  number: number;
  title: string;
  /** "Sample data" on every part of a demo report; null otherwise. */
  demoTag: string | null;
  startsNewPage: boolean;
  rows: ReportRow[];
  chart: ReportValueChart | null;
  tables: ReportTable[];
  lists: { title: string; items: string[] }[];
  notes: string[];
}

export interface ReportDocument {
  title: string;
  fileName: string;
  /** "Dec 19, 2026". */
  generatedOn: string;
  isDemo: boolean;
  /** A warning for the cover: demonstration data, or starting figures not yet replaced. Null when neither applies. */
  banner: string | null;
  disclaimer: string;
  sections: ReportSection[];
}

// ---------------------------------------------------------------------------
// Inputs
// ---------------------------------------------------------------------------

export interface ReportPropertyInput {
  /** Street address; null for the sample property. */
  addressLine: string | null;
  /** "Austin, TX 78704"; null when unknown. */
  locality: string | null;
  bedrooms: number | null;
  bathrooms: number | null;
  livingAreaSqft: number | null;
  yearBuilt: number | null;
  /** e.g. "Synced", "Live data not synced". */
  dataStatus: string | null;
  /** e.g. "Single Family"; left out of the report when unknown. */
  propertyType?: string | null;
}

export interface ReportValuationInput {
  estimatedValue: number | null;
  rangeLow: number | null;
  rangeHigh: number | null;
  askingPrice: number;
  /** Where the price came from, when it was not entered by hand. */
  askingPriceNote?: string;
  /** (estimate - asking) / asking, already computed by the workspace; null without an estimate. */
  deltaPercent: number | null;
  sourceLabel: string;
  asOf: string | null;
}

export interface ReportConfidenceInput {
  reliabilityLabel: string;
  reliabilityDetail: string;
  /** 0-1 automated valuation confidence; null when there is none. */
  confidence: number | null;
  /** True when a Buy was capped at Hold by low reliability. */
  isCapped: boolean;
  /** Why a Buy was reported as Investigate; null when it was not capped. */
  capReason: string | null;
  limitations: string[];
}

export interface ReportComparable {
  address: string;
  /** Listing (asking) price or advertised rent -- never a confirmed sale price. */
  price: number | null;
  sqft: number | null;
  distanceMiles: number | null;
  daysOnMarket: number | null;
  listedDate: string | null;
  /** Whether the reader kept it in the estimate; null when that does not apply. */
  included: boolean | null;
  /** The summary from explainComparable; null when not available. */
  relevance: string | null;
}

export interface ReportComparablesInput {
  rows: ReportComparable[];
  impliedLow: number | null;
  impliedHigh: number | null;
  sourceNote: string;
}

export interface ReportFinancialsInput {
  monthlyRent: number;
  acquisition: AcquisitionCosts;
  financing: FinancingOutput;
  yields: YieldMetrics;
}

export interface ReportScenarioColumn {
  name: string;
  outcome: ScenarioOutcome;
}

export interface ReportVerdictInput {
  ratingLabel: string;
  ratingLine: string;
  score: number;
  factors: AssessmentFactor[];
  positives: string[];
  risks: string[];
  /** "What would change the verdict", already worded. */
  changes: string[];
}

export interface ReportRiskInput {
  /** "Low", "Moderate" or "High". */
  gradeLabel: string;
  /** The reasons behind the grade, already worded. Empty when no warning sign applies. */
  reasons: string[];
  /** The base case with one thing made worse at a time. */
  scenarios: RiskScenario[];
}

export interface ReportInput {
  /** When the report is produced. Passed in; this module never reads the clock. */
  generatedOn: Date;
  /** True when no property is connected and the figures are demonstration data. */
  isDemo: boolean;
  /** A home typed in by hand and not looked up. With isDemo its figures stand among sample comparables; without, there are none. */
  ownProperty?: { title: string; locality: string } | null;
  /** True when a real property's price or size is still the untouched starting figure. */
  hasStartingFigures?: boolean;
  /** True when a connected property has no rent estimate and its rent is still the untouched starting figure. */
  hasStartingRent?: boolean;
  property: ReportPropertyInput;
  valuation: ReportValuationInput;
  confidence: ReportConfidenceInput;
  comparables: ReportComparablesInput;
  financials: ReportFinancialsInput;
  /** The live rent estimate and rental comparables the rent was checked against, where there are any. */
  rental: ReportRentalInput;
  /** ZIP-level listing figures from a live source; null when there are none. Never demo figures. */
  market: ReportMarketInput | null;
  /** The live data sources this report drew on. One left out prints as not available. */
  sources: ReportSourceInput[];
  /** First column is the baseline the others are compared against. */
  scenarios: { columns: ReportScenarioColumn[]; note: string | null };
  /** The base case at fixed horizons (five and ten years). */
  projection: HorizonSnapshot[];
  risk: ReportRiskInput;
  assumptions: PropertyAssumptions;
  /** Optional source of each assumption, from classifyAssumptions. */
  assumptionProvenance?: Record<AssumptionKey, InputProvenance>;
  verdict: ReportVerdictInput;
}

// ---------------------------------------------------------------------------
// Formatting
// ---------------------------------------------------------------------------

const MINUS = "−";
const WHOLE_DOLLAR_FLOOR = 10;

function money(value: number | null): string {
  return formatMetricValue("currency", value);
}

function count(value: number | null): string {
  return value === null || !Number.isFinite(value) ? NO_FIGURE : value.toLocaleString("en-US", { maximumFractionDigits: 1 });
}

function percent(value: number | null, digits = 1): string {
  if (value === null || !Number.isFinite(value)) return NO_FIGURE;
  return `${value < 0 ? MINUS : ""}${Math.abs(value).toFixed(digits)}%`;
}

function signedPercent(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return NO_FIGURE;
  return `${value < 0 ? MINUS : "+"}${Math.abs(value).toFixed(1)}%`;
}

/** "Dec 19, 2026", from the reader's local calendar date. */
export function formatGeneratedOn(generatedOn: Date): string {
  if (Number.isNaN(generatedOn.getTime())) return "date not available";
  return formatCalendarDate({ year: generatedOn.getFullYear(), month: generatedOn.getMonth() + 1, day: generatedOn.getDate() });
}

/** The document title, which browsers also offer as the saved PDF's name. */
export function reportTitle(addressLine: string | null, isDemo: boolean): string {
  const subject = addressLine && addressLine.trim() ? addressLine.trim() : UNNAMED_PROPERTY;
  return isDemo ? `${REPORT_BRAND} example report - ${SAMPLE_PROPERTY_NAME}` : `${REPORT_BRAND} report - ${subject}`;
}

function slug(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

function pad(value: number): string {
  return value < 10 ? `0${value}` : String(value);
}

/**
 * A safe file name without extension: "evalative-report-12-main-st-2026-12-19".
 * A demo report is always named as one and never carries an address.
 */
export function reportFileName(addressLine: string | null, generatedOn: Date, isDemo: boolean): string {
  const subject = isDemo ? "demo-report-sample-property" : `report-${slug(addressLine ?? "") || "property"}`;
  if (Number.isNaN(generatedOn.getTime())) return `evalative-${subject}`;
  const stamp = `${generatedOn.getFullYear()}-${pad(generatedOn.getMonth() + 1)}-${pad(generatedOn.getDate())}`;
  return `evalative-${subject}-${stamp}`;
}

// ---------------------------------------------------------------------------
// The fourteen parts
// ---------------------------------------------------------------------------

type SectionBody = Partial<Pick<ReportSection, "rows" | "chart" | "tables" | "lists" | "notes">>;

function section(id: ReportSectionId, isDemo: boolean, body: SectionBody): ReportSection {
  return {
    id,
    number: REPORT_SECTION_ORDER.indexOf(id) + 1,
    title: REPORT_SECTION_TITLES[id],
    demoTag: isDemo ? REPORT_DEMO_TAG : null,
    startsNewPage: NEW_PAGE_SECTIONS.indexOf(id) >= 0,
    rows: body.rows ?? [],
    chart: body.chart ?? null,
    tables: body.tables ?? [],
    lists: (body.lists ?? []).filter((list) => list.items.length > 0),
    notes: body.notes ?? [],
  };
}

const ownTagOf = (input: ReportInput) => (input.isDemo ? REPORT_OWN_TAG : REPORT_ENTERED_TAG);

function overviewSection(input: ReportInput, generatedOn: string): ReportSection {
  const property = input.property;
  const own = input.ownProperty;
  const address = own ? own.title : input.isDemo ? SAMPLE_PROPERTY_NAME : property.addressLine ?? UNNAMED_PROPERTY;
  return section("overview", input.isDemo, {
    rows: [
      { label: "Property", value: address },
      { label: "Location", value: own ? own.locality || NO_FIGURE : input.isDemo ? NO_FIGURE : property.locality ?? NO_FIGURE },
      ...(property.propertyType ? [{ label: "Property type", value: property.propertyType }] : []),
      { label: "Bedrooms", value: count(property.bedrooms) },
      { label: "Bathrooms", value: count(property.bathrooms) },
      { label: "Living area", value: property.livingAreaSqft === null ? NO_FIGURE : `${count(property.livingAreaSqft)} sq ft` },
      { label: "Year built", value: property.yearBuilt === null ? NO_FIGURE : String(property.yearBuilt) },
      { label: "Data status", value: own ? ownTagOf(input) : input.isDemo ? "Sample data" : property.dataStatus ?? NO_FIGURE },
      { label: "Report prepared", value: generatedOn },
    ],
    notes: [`${NO_FIGURE} means no value was reported. It is not a guess.`],
  });
}

function valueChart({ estimatedValue, rangeLow, rangeHigh, askingPrice }: ReportValuationInput): ReportValueChart | null {
  if (estimatedValue === null || askingPrice <= 0) return null;
  const range = rangeLow !== null && rangeHigh !== null ? { low: rangeLow, high: rangeHigh, text: `Estimate range ${money(rangeLow)} to ${money(rangeHigh)}` } : null;
  const estimate = { value: estimatedValue, text: `Estimate ${money(estimatedValue)}` };
  const asking = { value: askingPrice, text: `List price ${money(askingPrice)}` };
  return { estimate, asking, range, description: [estimate.text, asking.text, range?.text].filter(Boolean).join(". ") };
}

function valuationSection(input: ReportInput): ReportSection {
  const valuation = input.valuation;
  const hasRange = valuation.rangeLow !== null && valuation.rangeHigh !== null;
  const asOf = formatAsOf(valuation.asOf);
  return section("valuation", input.isDemo, {
    chart: valueChart(valuation),
    rows: [
      { label: "Estimated value", value: money(valuation.estimatedValue) },
      { label: "Estimate range", value: hasRange ? `${money(valuation.rangeLow)} to ${money(valuation.rangeHigh)}` : NO_FIGURE },
      { label: "List price", value: money(valuation.askingPrice), note: valuation.askingPriceNote },
      { label: "Estimate against list price", value: signedPercent(valuation.deltaPercent) },
      { label: "Basis", value: valuation.sourceLabel },
      { label: "Valuation as of", value: input.isDemo ? "Not applicable to sample data" : asOf ?? "date not reported" },
    ],
  });
}

function confidenceSection(input: ReportInput): ReportSection {
  const confidence = input.confidence;
  const excluded = input.verdict.factors.filter((factor) => factor.points === null).map((factor) => `${factor.label}: excluded, no data.`);
  const capped = confidence.isCapped ? [`The verdict was capped from Buy to Investigate.${confidence.capReason ? ` ${confidence.capReason}` : ""}`] : [];
  const demo = input.isDemo ? [input.ownProperty ? "The estimated value comes from sample comparables, not from real listings near this property." : "These figures use the example property, not a real address."] : [];
  return section("confidence", input.isDemo, {
    rows: [
      { label: "Reliability", value: confidence.reliabilityLabel, note: confidence.reliabilityDetail },
      { label: "Computer estimate confidence", value: confidence.confidence === null ? "Not available" : percent(confidence.confidence * 100, 0) },
    ],
    lists: [{ title: "Limitations", items: [...demo, ...capped, ...excluded, ...confidence.limitations] }],
    notes: [REPORT_DISCLAIMER],
  });
}

/** Whole dollars for a sale price per sq ft; cents for a rent per sq ft, which is a few dollars at most. */
function pricePerSqft(value: number): string {
  return value >= WHOLE_DOLLAR_FLOOR ? money(value) : `$${value.toFixed(2)}`;
}

function comparableRow(comp: ReportComparable): string[] {
  const perSqft = comp.price !== null && comp.sqft !== null && comp.sqft > 0 ? pricePerSqft(comp.price / comp.sqft) : NO_FIGURE;
  return [
    comp.address,
    money(comp.price),
    count(comp.sqft),
    perSqft,
    comp.distanceMiles === null ? NO_FIGURE : `${comp.distanceMiles.toFixed(1)} mi`,
    comp.daysOnMarket === null ? NO_FIGURE : String(comp.daysOnMarket),
    formatAsOf(comp.listedDate) ?? NO_FIGURE,
    comp.included === null ? NO_FIGURE : comp.included ? "Yes" : "No",
    comp.relevance ?? NO_FIGURE,
  ];
}

function comparablesSection(input: ReportInput): ReportSection {
  const comparables = input.comparables;
  const priceHeading = input.isDemo ? "Sample price" : "Listed price";
  const hasRange = comparables.impliedLow !== null && comparables.impliedHigh !== null;
  const table: ReportTable = {
    caption: input.isDemo ? "Sample comparables" : "Comparable listings",
    columns: ["Listing", priceHeading, "Sq ft", "$/sq ft", "Distance", "Days listed", "Listed", "In range", "Why it is relevant"],
    rows: comparables.rows.map(comparableRow),
  };
  const limitation = input.isDemo
    ? "Example figures, not real listings."
    : "Listing (asking) prices, not confirmed sale prices.";
  return section("comparables", input.isDemo, {
    rows: [
      { label: "Comparables shown", value: String(comparables.rows.length) },
      { label: "Range they imply", value: hasRange ? `${money(comparables.impliedLow)} to ${money(comparables.impliedHigh)}` : NO_FIGURE },
    ],
    tables: comparables.rows.length > 0 ? [table] : [],
    notes: comparables.rows.length > 0 ? [comparables.sourceNote, limitation] : ["No comparables are available for this property.", limitation],
  });
}

function monthly(value: number): string {
  return formatMetricValue("currencyPerMonth", value);
}

function financialsSection(input: ReportInput): ReportSection {
  const { acquisition, financing, yields, monthlyRent } = input.financials;
  const cash: ReportTable = {
    caption: "Cash needed at purchase",
    columns: ["Item", "Amount"],
    rows: [
      ["Down payment", money(acquisition.downPayment)],
      ["Closing costs", money(acquisition.closingCosts)],
      ["Renovation", money(acquisition.renovationBudget)],
      ["Total cash required", money(acquisition.totalCapitalRequired)],
      ["Loan amount", money(acquisition.loanAmount)],
    ],
  };
  const month: ReportTable = {
    caption: "A typical month",
    columns: ["Item", "Amount"],
    rows: [
      ["Rent at full occupancy", monthly(monthlyRent)],
      ["Allowance for empty months", monthly(-financing.monthlyVacancyLoss)],
      ["Management", monthly(-financing.monthlyManagement)],
      ["Mortgage", monthly(-financing.monthlyMortgagePayment)],
      ["Property tax", monthly(-financing.monthlyPropertyTax)],
      ["Insurance", monthly(-financing.monthlyInsurance)],
      ["HOA", monthly(-financing.monthlyHoa)],
      ["Maintenance", monthly(-financing.monthlyMaintenance)],
      ["Monthly cash flow", monthly(financing.monthlyRentalYield)],
    ],
  };
  return section("financials", input.isDemo, {
    rows: [
      { label: "Gross yield", value: percent(yields.grossYieldPercent) },
      { label: "Cap rate", value: percent(yields.capRatePercent) },
      { label: "Net yield", value: percent(yields.netYieldPercent) },
      { label: "Net operating income (NOI) per year", value: money(yields.noiAnnual) },
      { label: "DSCR", value: formatMetricValue("ratio", yields.dscr), note: yields.dscr === null ? "No mortgage." : undefined },
      { label: "Rented time needed to cover costs", value: percent(yields.breakEvenOccupancyPercent) },
    ],
    tables: [cash, month],
    notes: [`Model estimates calculated from the figures in part ${REPORT_SECTION_ORDER.indexOf("assumptions") + 1}.`],
  });
}

function rentalSection(input: ReportInput): ReportSection {
  const { monthlyRent, yields, financing } = input.financials;
  return section("rental", input.isDemo, rentalPartBody({ isDemo: input.isDemo, hasOwnFigures: Boolean(input.ownProperty), monthlyRent, yields, financing, assumptions: input.assumptions, rental: input.rental }));
}

function marketSection(input: ReportInput): ReportSection {
  return section("market", input.isDemo, marketPartBody(input.isDemo, input.market));
}

function sourcesSection(input: ReportInput): ReportSection {
  return section(
    "sources",
    input.isDemo,
    sourcesPartBody({ isDemo: input.isDemo, hasOwnFigures: Boolean(input.ownProperty), sources: input.sources, assumptions: input.assumptions, provenance: input.assumptionProvenance }),
  );
}

function scenarioCell(columns: ReportScenarioColumn[], index: number, metricIndex: number): string {
  const metric = SCENARIO_METRICS[metricIndex];
  const value = formatMetricValue(metric.unit, columns[index].outcome[metric.key]);
  if (index === 0) return value;
  const diff = diffScenarios(columns[0].outcome, columns[index].outcome)[metricIndex];
  return diff.direction === "same" || diff.delta === null ? value : `${value} (${formatMetricDelta(metric.unit, diff.delta)})`;
}

function scenariosSection(input: ReportInput): ReportSection {
  const columns = input.scenarios.columns;
  if (columns.length === 0) {
    return section("scenarios", input.isDemo, { notes: ["No scenarios to compare."] });
  }
  const table: ReportTable = {
    caption: columns.length > 1 ? `Each scenario against ${columns[0].name}` : columns[0].name,
    columns: ["Result", ...columns.map((column) => column.name)],
    rows: SCENARIO_METRICS.map((metric, metricIndex) => [metric.label, ...columns.map((_, index) => scenarioCell(columns, index, metricIndex))]),
  };
  const notes = ["Model estimates. Differences in brackets are against the first column."];
  return section("scenarios", input.isDemo, { tables: [table], notes: input.scenarios.note ? [...notes, input.scenarios.note] : notes });
}

/**
 * The seller's decision that needs nothing beyond the report's own
 * assumptions (lib/decisions.ts): sell or rent out. Figures, sentences and
 * risks are that module's, so the report and the seller advice cannot
 * disagree. Renovation needs figures this report does not hold, so it is
 * named as not included rather than guessed. Placed after the assumptions so the
 * part numbers other parts refer to (2, 4, 6, 8, 11) do not move.
 */
function decisionsSection(input: ReportInput): ReportSection {
  const reports = [decideSellVsRent(input.assumptions)];
  const ready = reports.filter((report): report is DecisionReady => report.status === "ok");
  const notes = reports.flatMap((report) =>
    report.status === "insufficient_data" ? [`${CLIENT_DECISIONS[report.id].title}: not enough information (${report.missing.map(forClientPaper).join("; ")}).`] : [],
  );
  if (ready.length === 0) {
    return section("decisions", input.isDemo, { notes });
  }
  const tables: ReportTable[] = ready.map((report) => ({
    caption: `${CLIENT_DECISIONS[report.id].title}, ${report.horizon}`,
    columns: ["", ...report.options.map((option) => (option.key === report.recommendedKey ? `${option.label} (recommended)` : option.label))],
    rows: [
      ["Cash needed up front", ...report.options.map((option) => money(option.initialCapital))],
      ["Paid out over the period", ...report.options.map((option) => money(option.totalCost))],
      ["Monthly cash flow", ...report.options.map((option) => signedMoney(option.monthlyCashFlow))],
      ...report.scenarios.map((scenario) => [
        `${scenario.label} case`,
        ...report.options.map((option) => (option.key === scenario.recommendedKey ? `Ahead by ${money(scenario.advantage)}` : "")),
      ]),
    ],
  }));
  return section("decisions", input.isDemo, {
    rows: ready.flatMap((report) => [
      { label: CLIENT_DECISIONS[report.id].title, value: answerInWords(report), note: forClientPaper(report.explanation) },
      { label: "Break-even", value: forClientPaper(report.breakEven.sentence) },
    ]),
    tables,
    lists: ready.map((report) => ({ title: `${CLIENT_DECISIONS[report.id].title}: risks to weigh`, items: report.risks.map(forClientPaper) })),
    notes: [
      ...notes,
      "The three cases are fixed shifts applied to the figures in this report, not forecasts.",
      "Renovating before a sale depends on quotes this report does not hold, so it is not included.",
    ],
  });
}

function signedMoney(value: number): string {
  if (!Number.isFinite(value)) return NO_FIGURE;
  if (Math.round(value) === 0) return "No change";
  return `${value < 0 ? MINUS : "+"}${money(Math.abs(value))}`;
}

function projectionSection(input: ReportInput): ReportSection {
  if (input.projection.length === 0) {
    return section("projection", input.isDemo, { notes: ["No projection to show."] });
  }
  const table: ReportTable = {
    caption: "The expected case if held for five and ten years",
    columns: ["After", "Property value", "Loan left", "Equity", "Cash flow so far", "Net if sold"],
    rows: input.projection.map((point) => [
      `${point.years} years`,
      money(point.propertyValue),
      money(point.loanBalance),
      money(point.equity),
      signedMoney(point.cumulativeCashFlow),
      signedMoney(point.netIfSold),
    ]),
  };
  return section("projection", input.isDemo, {
    tables: [table],
    notes: [
      `Value grows at ${percent(input.assumptions.annualAppreciationPercent)} a year; ${rentAndCostClause(input.assumptions)}.`,
      "Net if sold is the sale price after selling costs and the loan, plus cash flow so far, minus the cash put in. A projection of the figures above, not a forecast.",
    ],
  });
}

function riskSection(input: ReportInput): ReportSection {
  const risk = input.risk;
  const table: ReportTable = {
    caption: "What each setback would cost, one at a time, against the expected case",
    columns: ["If this happens", "Cash flow / month", "Cash flow / year", "Profit at sale"],
    rows: risk.scenarios.map((scenario) => [
      `${scenario.title}. ${scenario.change}`,
      signedMoney(scenario.monthlyCashFlowChange),
      signedMoney(scenario.annualCashFlowChange),
      signedMoney(scenario.netProfitChange),
    ]),
  };
  return section("risk", input.isDemo, {
    rows: [{ label: "Risk grade", value: risk.gradeLabel, note: risk.reasons.length === 0 ? "None of the warning signs applies." : undefined }],
    tables: risk.scenarios.length > 0 ? [table] : [],
    lists: [{ title: "Why", items: risk.reasons }],
    notes: [
      "The grade counts five warning signs in the model and does not change the verdict score. Its thresholds are Evalative's own judgment, not a market standard.",
      "The setbacks are fixed illustrations, not predictions, and can arrive together; the figures do not add them up.",
    ],
  });
}

function assumptionsSection(input: ReportInput): ReportSection {
  const provenance = input.assumptionProvenance;
  const isSampleHome = input.isDemo && !input.ownProperty;
  const table: ReportTable = {
    caption: "Every figure the model was given",
    columns: provenance ? ["Assumption", "Value", "Source"] : ["Assumption", "Value"],
    rows: ASSUMPTION_KEYS.map((key) => {
      const cells = [ASSUMPTION_LABEL[key], formatAssumption(key, input.assumptions[key])];
      if (!provenance) return cells;
      const kind = figureKindOf(provenance[key], isSampleHome);
      return [...cells, kind === "yours" ? ENTERED_LABEL : FIGURE_KINDS[kind].label];
    }),
  };
  return section("assumptions", input.isDemo, {
    tables: [table],
    notes: [`Over the years it is held, ${rentAndCostClause(input.assumptions)}.`],
  });
}

function verdictSection(input: ReportInput): ReportSection {
  const verdict = input.verdict;
  const isPriceStarting = input.valuation.askingPriceNote === STARTING_PRICE_NOTE;
  const factors: ReportTable = {
    caption: "How the score is made up",
    columns: ["Factor", "Points", "Measure"],
    rows: verdict.factors.map((factor) => [
      factor.label,
      factor.points === null ? "Excluded, no data" : `${factor.points} / ${factor.maxPoints}`,
      factor.measure,
    ]),
  };
  return section("verdict", input.isDemo, {
    rows: [
      isPriceStarting ? { label: "Verdict", value: "Not yet", note: NO_VERDICT_REASON } : { label: "Verdict", value: verdict.ratingLabel, note: verdict.ratingLine },
      { label: "Score", value: `${Math.round(verdict.score)} / 100`, ...(isPriceStarting ? { note: "Scores the starting figure, not this property." } : {}) },
    ],
    tables: verdict.factors.length > 0 ? [factors] : [],
    lists: [
      { title: "In its favor", items: verdict.positives },
      { title: "Risks", items: verdict.risks },
      { title: "What would change the verdict", items: verdict.changes },
    ],
    notes: [REPORT_DISCLAIMER],
  });
}

/** What has to be said above the figures, or null when they are all this property's own. */
function reportBanner({ ownProperty, isDemo, hasStartingFigures, hasStartingRent }: ReportInput): string | null {
  if (isDemo && ownProperty) return hasStartingFigures ? REPORT_OWN_STARTING_BANNER : REPORT_OWN_BANNER;
  if (isDemo) return REPORT_DEMO_BANNER;
  if (ownProperty) return hasStartingFigures ? REPORT_ENTERED_STARTING_BANNER : REPORT_ENTERED_BANNER;
  if (!hasStartingRent) return hasStartingFigures ? REPORT_STARTING_FIGURES_BANNER : null;
  return hasStartingFigures ? `${REPORT_STARTING_FIGURES_BANNER} ${REPORT_STARTING_RENT_TOO}` : REPORT_STARTING_RENT_BANNER;
}

/** The whole report, fourteen parts in order, ready for a print component to render. */
export function buildReportDocument(input: ReportInput): ReportDocument {
  const generatedOn = formatGeneratedOn(input.generatedOn);
  const own = input.ownProperty ?? null;
  const addressLine = own ? own.title : input.property.addressLine;
  const isSampleProperty = input.isDemo && !own;
  const sections = [
    overviewSection(input, generatedOn),
    valuationSection(input),
    confidenceSection(input),
    comparablesSection(input),
    financialsSection(input),
    rentalSection(input),
    scenariosSection(input),
    marketSection(input),
    projectionSection(input),
    riskSection(input),
    assumptionsSection(input),
    decisionsSection(input),
    sourcesSection(input),
    verdictSection(input),
  ];
  return {
    title: reportTitle(addressLine, isSampleProperty),
    fileName: reportFileName(addressLine, input.generatedOn, isSampleProperty),
    generatedOn,
    isDemo: input.isDemo,
    banner: reportBanner(input),
    disclaimer: REPORT_DISCLAIMER,
    sections: own ? sections.map((part) => ({ ...part, demoTag: ownTagOf(input) })) : sections,
  };
}
