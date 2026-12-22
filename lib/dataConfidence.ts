/**
 * lib/dataConfidence.ts
 *
 * How much the figures on a property's analysis can be trusted, measured
 * from the evidence itself: where the valuation came from, how sure its
 * model was, how many comparables stand behind it, how old it is, and how
 * many of the inputs are real rather than starting figures. A measure that
 * cannot be made is reported as unknown; it is never assumed good or bad.
 * The thresholds match the verdict's own reliability bands (80% and 50%).
 */

export type ConfidenceLevel = "high" | "medium" | "low" | "sample";
export type MeasureRating = "good" | "fair" | "poor" | "unknown";

export const CONFIDENCE_LEVEL_LABEL: Record<ConfidenceLevel, string> = { high: "High", medium: "Medium", low: "Low", sample: "Sample data" };

export const CONFIDENCE_LIMITS = {
  avmGood: 0.8,
  avmFair: 0.5,
  compsGood: 5,
  compsFair: 3,
  freshDays: 30,
  usableDays: 90,
  /** Average rating (good 2, fair 1, poor 0) at which the level steps up. */
  highAverage: 1.5,
  mediumAverage: 0.8,
} as const;

export interface DataConfidenceInput {
  isSampleData: boolean;
  /** The estimate is an automated valuation for this address (not implied from comparables). */
  usingRealAvm: boolean;
  /** The valuation model's own confidence, 0-1; null when not reported. */
  avmConfidence: number | null;
  /** Comparables included in the estimate; null when unknown. */
  comparableCount: number | null;
  /** The valuation's date (ISO); null when not reported. */
  valuationAsOf: string | null;
  /** The date to measure age against (ISO). Passed in so the result is repeatable. */
  today: string;
  /** The price has been entered, not left at the starting figure. */
  hasEnteredPrice: boolean;
  /** The living area is known, not a starting figure. */
  hasKnownArea: boolean;
  /** The rent has a live estimate to compare with. */
  hasCheckedRent: boolean;
}

export interface ConfidenceMeasure {
  id: "source" | "model" | "comparables" | "recency" | "inputs";
  label: string;
  value: string;
  rating: MeasureRating;
}

export interface DataConfidence {
  level: ConfidenceLevel;
  measures: ConfidenceMeasure[];
  /** Measures that could be made, out of measures.length. */
  measuredCount: number;
}

const MS_PER_DAY = 86_400_000;

/** Whole days from `from` to `to`; null when either date is unreadable or `from` is in the future. */
export function daysBetween(from: string | null, to: string): number | null {
  if (!from) return null;
  const start = Date.parse(from);
  const end = Date.parse(to);
  if (!Number.isFinite(start) || !Number.isFinite(end) || start > end) return null;
  return Math.floor((end - start) / MS_PER_DAY);
}

function sourceMeasure(input: DataConfidenceInput): ConfidenceMeasure {
  const count = input.comparableCount ?? 0;
  if (input.usingRealAvm) return { id: "source", label: "Valuation source", value: "Automated valuation for this address", rating: "good" };
  if (count > 0) return { id: "source", label: "Valuation source", value: "Implied from comparable listings only", rating: "fair" };
  return { id: "source", label: "Valuation source", value: "No valuation", rating: "poor" };
}

function modelMeasure(confidence: number | null): ConfidenceMeasure {
  const base = { id: "model" as const, label: "Model confidence" };
  if (confidence === null) return { ...base, value: "Not reported", rating: "unknown" };
  const rating: MeasureRating = confidence >= CONFIDENCE_LIMITS.avmGood ? "good" : confidence >= CONFIDENCE_LIMITS.avmFair ? "fair" : "poor";
  return { ...base, value: `${Math.round(confidence * 100)}%`, rating };
}

function comparablesMeasure(count: number | null): ConfidenceMeasure {
  const base = { id: "comparables" as const, label: "Comparables used" };
  if (count === null) return { ...base, value: "Not known", rating: "unknown" };
  const rating: MeasureRating = count >= CONFIDENCE_LIMITS.compsGood ? "good" : count >= CONFIDENCE_LIMITS.compsFair ? "fair" : "poor";
  return { ...base, value: count === 0 ? "None" : String(count), rating };
}

function recencyMeasure(asOf: string | null, today: string): ConfidenceMeasure {
  const base = { id: "recency" as const, label: "Age of the valuation" };
  const days = daysBetween(asOf, today);
  if (days === null) return { ...base, value: "Date not reported", rating: "unknown" };
  const rating: MeasureRating = days <= CONFIDENCE_LIMITS.freshDays ? "good" : days <= CONFIDENCE_LIMITS.usableDays ? "fair" : "poor";
  return { ...base, value: days === 0 ? "Today" : `${days} day${days === 1 ? "" : "s"} old`, rating };
}

function inputsMeasure(input: DataConfidenceInput): ConfidenceMeasure {
  const checks = [input.hasEnteredPrice, input.hasKnownArea, input.hasCheckedRent];
  const real = checks.filter(Boolean).length;
  const rating: MeasureRating = real === checks.length ? "good" : real === checks.length - 1 ? "fair" : "poor";
  return { id: "inputs", label: "Price, size and rent confirmed", value: `${real} of ${checks.length}`, rating };
}

const RATING_SCORE: Record<Exclude<MeasureRating, "unknown">, number> = { good: 2, fair: 1, poor: 0 };

export function assessDataConfidence(input: DataConfidenceInput): DataConfidence {
  const measures = [sourceMeasure(input), modelMeasure(input.avmConfidence), comparablesMeasure(input.comparableCount), recencyMeasure(input.valuationAsOf, input.today), inputsMeasure(input)];
  const measured = measures.filter((measure) => measure.rating !== "unknown");
  if (input.isSampleData) return { level: "sample", measures, measuredCount: measured.length };
  const total = measured.reduce((sum, measure) => sum + RATING_SCORE[measure.rating as Exclude<MeasureRating, "unknown">], 0);
  const average = measured.length === 0 ? 0 : total / measured.length;
  const level: ConfidenceLevel = average >= CONFIDENCE_LIMITS.highAverage ? "high" : average >= CONFIDENCE_LIMITS.mediumAverage ? "medium" : "low";
  return { level, measures, measuredCount: measured.length };
}
