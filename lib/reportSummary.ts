/**
 * lib/reportSummary.ts
 *
 * Page one of the property report: who it is about, the verdict, the key
 * figures, the reasons and risks, the evidence, and the sources and limits.
 * All of it is read back from the finished document (lib/reportDocument.ts),
 * so page one cannot disagree with the parts behind it, and a saved copy has
 * one too. Nothing is calculated here.
 *
 * A part the preparer left out does not come back through page one. The
 * figures the cover has always carried stay: the estimate, the asking price,
 * the verdict and the reliability.
 */

import { NO_VERDICT_REASON, PRICE_FROM_VALUATION_NOTE, STARTING_PRICE_NOTE } from "./reportDocument";
import type { ReportDocument, ReportRow, ReportSection, ReportSectionId, ReportValueChart } from "./reportDocument";
import { coverFigures, visibleSections, type ReportLayout } from "./reportLayout";
import { ASSUMPTION_LABEL, NO_FIGURE } from "./scenarioCompare";

const MINUS = "−";
const MAX_LIMITS = 3;

export type SummaryTone = "positive" | "negative";

export interface SummaryFigure {
  label: string;
  value: string;
  note?: string;
  /** Set only on money that can go either way. */
  tone?: SummaryTone;
}

export interface SummarySource {
  name: string;
  supplier: string;
  asOf: string;
}

export interface ReportSummary {
  property: string;
  location: string | null;
  /** "3 bedrooms · 2 bathrooms · 1,600 sq ft · built 1988", without what was not reported. */
  facts: string | null;
  dataStatus: string | null;
  valuationAsOf: string | null;
  /** Null while the price is still a starting figure: a verdict would not be about this home. */
  verdict: { label: string; score: string | null } | null;
  /** The executive summary, one sentence each. */
  sentences: string[];
  figures: SummaryFigure[];
  positives: string[];
  risks: string[];
  changes: string[];
  /** False when the preparer left the verdict part out, and its reasons with it. */
  hasReasons: boolean;
  evidence: { chart: ReportValueChart | null; rows: ReportRow[]; notes: string[] };
  limits: string[];
  /** Limits that are only in part 3. */
  moreLimits: number;
  sources: SummarySource[];
  /** What the sources part says about them as a whole. */
  sourceNote: string | null;
}

type Parts = Partial<Record<ReportSectionId, ReportSection>>;

const byId = (sections: ReportSection[]): Parts => Object.fromEntries(sections.map((section) => [section.id, section]));

const rowOf = (section: ReportSection | undefined, label: string): ReportRow | undefined => section?.rows.find((row) => row.label === label);

/** A row's value, or null when there is none to show. */
function valueOf(section: ReportSection | undefined, label: string): string | null {
  const value = rowOf(section, label)?.value;
  return value === undefined || value === NO_FIGURE ? null : value;
}

function cellsOf(section: ReportSection | undefined, name: string): string[] | null {
  return section?.tables.flatMap((table) => table.rows).find((cells) => cells[0] === name) ?? null;
}

const listOf = (section: ReportSection | undefined, title: string): string[] => section?.lists.find((list) => list.title === title)?.items ?? [];

function factsLine(overview: ReportSection | undefined): string | null {
  const count = (label: string, one: string, many: string) => {
    const value = valueOf(overview, label);
    return value === null ? [] : [`${value} ${value === "1" ? one : many}`];
  };
  const area = valueOf(overview, "Living area");
  const year = valueOf(overview, "Year built");
  const type = valueOf(overview, "Property type");
  const facts = [
    ...(type ? [type] : []),
    ...count("Bedrooms", "bedroom", "bedrooms"),
    ...count("Bathrooms", "bathroom", "bathrooms"),
    ...(area ? [area] : []),
    ...(year ? [`built ${year}`] : []),
  ];
  return facts.length > 0 ? facts.join(" · ") : null;
}

/** Reads the sign the document printed: "+4.3%" is above, "−2.1%" below, "+0.0%" neither. */
function gapWords(delta: string): string {
  const size = delta.replace(/^[+−]/, "");
  if (/^0\.0%$/.test(size)) return "in line with";
  return `${size} ${delta.startsWith(MINUS) ? "below" : "above"}`;
}

function priceSentence(valuation: ReportSection | undefined): string {
  const asking = rowOf(valuation, "Asking price");
  const estimate = valueOf(valuation, "Estimated value");
  const delta = valueOf(valuation, "Estimate against asking price");
  const price = asking?.value ?? NO_FIGURE;
  if (asking?.note === STARTING_PRICE_NOTE) return NO_VERDICT_REASON;
  if (asking?.note === PRICE_FROM_VALUATION_NOTE) return `No asking price was entered, so the computer estimate of ${price} stands in for it.`;
  if (estimate === null || delta === null) return `The asking price is ${price}. There is no estimated value to compare it with.`;
  return `The estimated value of ${estimate} is ${gapWords(delta)} the asking price of ${price}.`;
}

function cashFlowSentence(cashFlow: string): string {
  const amount = cashFlow.replace(MINUS, "").replace("/mo", "");
  if (amount === "$0") return "After the mortgage and running costs, the rent breaks even each month.";
  if (cashFlow.startsWith(MINUS)) return `After the mortgage and running costs, holding it takes ${amount} a month more than the rent brings in.`;
  return `After the mortgage and running costs, the rent leaves ${amount} a month.`;
}

const cashFlowOf = (financials: ReportSection | undefined): string | null => cellsOf(financials, "Money left each month")?.[1] ?? null;

/** Where the price came from: the note printed beside it, else its source in the assumptions part. */
function priceNote(parts: Parts): string | undefined {
  return rowOf(parts.valuation, "Asking price")?.note ?? cellsOf(parts.assumptions, ASSUMPTION_LABEL.homeValue)?.[2];
}

function valueFigures(report: ReportDocument, all: Parts): SummaryFigure[] {
  const [estimate, asking] = ["Estimated value", "Asking price"].map((label) => coverFigures(report).find((figure) => figure.label.startsWith(label)));
  const range = valueOf(all.valuation, "Estimate range");
  return [
    ...(estimate ? [{ ...estimate, note: range ? `Range ${range}` : undefined }] : []),
    ...(asking ? [{ ...asking, note: priceNote(all) }] : []),
  ];
}

function moneyFigures(financials: ReportSection | undefined): SummaryFigure[] {
  if (!financials) return [];
  const cashFlow = cashFlowOf(financials);
  const cash = cellsOf(financials, "Total cash required")?.[1];
  const ratio = (label: string): SummaryFigure[] => {
    const row = rowOf(financials, label);
    return row ? [{ label, value: row.value, note: row.note }] : [];
  };
  return [
    ...(cashFlow ? [{ label: "Money left each month", value: cashFlow, note: "After mortgage and running costs", tone: cashFlow.startsWith(MINUS) ? ("negative" as const) : ("positive" as const) }] : []),
    ...(cash ? [{ label: "Cash needed", value: cash, note: "Down payment, closing costs, renovation" }] : []),
    ...ratio("Return before costs"),
    ...ratio("Return without a loan"),
    ...ratio("Mortgage covered by rent"),
  ];
}

function reliabilityFigure(confidence: ReportSection | undefined): SummaryFigure[] {
  const reliability = rowOf(confidence, "Reliability");
  const percent = valueOf(confidence, "Computer estimate confidence");
  if (!reliability) return [];
  return [{ label: "Estimate reliability", value: reliability.value, note: percent && percent.endsWith("%") ? `Valuation confidence ${percent}` : undefined }];
}

function evidenceOf(shown: Parts): ReportSummary["evidence"] {
  const { valuation, comparables } = shown;
  const basis = rowOf(valuation, "Basis");
  const isAvailable = (row: ReportRow | undefined): row is ReportRow => row !== undefined && row.value !== NO_FIGURE;
  return {
    chart: valuation?.chart ?? null,
    rows: [basis, rowOf(comparables, "Similar homes shown"), rowOf(comparables, "Range they imply")].filter(isAvailable),
    // The part's own notes: who supplied the listings, and that their prices are asking prices.
    notes: comparables?.notes ?? [],
  };
}

export function summariseReport(report: ReportDocument, layout: ReportLayout): ReportSummary {
  const all = byId(report.sections);
  const shown = byId(visibleSections(report, layout));
  const isPriceStarting = rowOf(all.valuation, "Asking price")?.note === STARTING_PRICE_NOTE;
  const verdictRow = rowOf(all.verdict, "Verdict");
  const cashFlow = cashFlowOf(shown.financials);
  const limits = listOf(all.confidence, "Limitations");
  const sourceTable = all.sources?.tables[0];
  return {
    property: rowOf(all.overview, "Property")?.value ?? NO_FIGURE,
    location: valueOf(all.overview, "Location"),
    facts: factsLine(all.overview),
    dataStatus: valueOf(all.overview, "Data status"),
    valuationAsOf: report.isDemo ? null : valueOf(all.valuation, "Valuation as of"),
    verdict: isPriceStarting || !verdictRow ? null : { label: verdictRow.value, score: valueOf(shown.verdict, "Score") },
    sentences: [
      ...(verdictRow?.note && !isPriceStarting ? [verdictRow.note] : []),
      priceSentence(all.valuation),
      ...(cashFlow ? [cashFlowSentence(cashFlow)] : []),
    ],
    figures: [...valueFigures(report, all), ...moneyFigures(shown.financials), ...reliabilityFigure(all.confidence)],
    positives: listOf(shown.verdict, "In its favor"),
    risks: listOf(shown.verdict, "Risks"),
    changes: listOf(shown.verdict, "What would change the verdict"),
    hasReasons: shown.verdict !== undefined,
    evidence: evidenceOf(shown),
    limits: limits.slice(0, MAX_LIMITS),
    moreLimits: Math.max(0, limits.length - MAX_LIMITS),
    sources: (sourceTable?.rows ?? []).map(([name, supplier, , asOf]) => ({ name, supplier, asOf })),
    sourceNote: all.sources?.notes[0] ?? null,
  };
}
