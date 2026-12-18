/**
 * lib/marketRealityCheck.ts
 *
 * Puts two of the user's own assumptions next to real public data from the
 * valuation report: annual appreciation vs FHFA price trends for the
 * neighbourhood (census tract) and the metro/state, and the mortgage rate
 * vs Freddie Mac's weekly 30-year average and its 52-week range. Nothing
 * here changes the user's numbers; it only says where they sit.
 */

export interface TrendSeriesLike {
  geography: string;
  /** Display name for a metro/state series (the report's location.metro_name); unused for a tract. */
  name: string;
  yoy_change_pct: number | null;
  annualized_5yr_pct: number | null;
}

export interface AppreciationReference {
  label: string;
  value: number;
}

export type Position = "below" | "within" | "above";

export interface AppreciationCheck {
  assumed: number;
  references: AppreciationReference[];
  position: Position;
}

function areaLabel(series: TrendSeriesLike): string {
  return series.geography === "tract" ? "This neighbourhood" : series.name;
}

export function checkAppreciation(
  assumedPercent: number,
  trend: { neighborhood: TrendSeriesLike | null; metro: TrendSeriesLike | null },
): AppreciationCheck | null {
  const references: AppreciationReference[] = [];
  for (const series of [trend.neighborhood, trend.metro]) {
    if (!series) continue;
    if (series.annualized_5yr_pct !== null) {
      references.push({ label: `${areaLabel(series)} — average a year over 5 years`, value: series.annualized_5yr_pct });
    }
    if (series.yoy_change_pct !== null) {
      references.push({ label: `${areaLabel(series)} — last year`, value: series.yoy_change_pct });
    }
  }
  if (references.length === 0) return null;
  const values = references.map((r) => r.value);
  const position: Position =
    assumedPercent > Math.max(...values) ? "above" : assumedPercent < Math.min(...values) ? "below" : "within";
  return { assumed: assumedPercent, references, position };
}

/** Within this many percentage points of today's average counts as "near". */
export const RATE_NEAR_BAND_PCT_POINTS = 0.25;

export interface RateCheck {
  assumed: number;
  current: number;
  latestWeek: string;
  low: number;
  high: number;
  gapPctPoints: number;
  position: "below" | "near" | "above";
}

export function checkInterestRate(
  assumedPercent: number,
  rates: { current_rate_percent: number; points: { week_ending: string; rate_percent: number }[] } | null,
): RateCheck | null {
  if (!rates || rates.points.length === 0) return null;
  const values = rates.points.map((p) => p.rate_percent);
  const gap = assumedPercent - rates.current_rate_percent;
  const position = Math.abs(gap) <= RATE_NEAR_BAND_PCT_POINTS ? "near" : gap < 0 ? "below" : "above";
  return {
    assumed: assumedPercent,
    current: rates.current_rate_percent,
    latestWeek: rates.points[rates.points.length - 1].week_ending,
    low: Math.min(...values),
    high: Math.max(...values),
    gapPctPoints: Math.round(gap * 100) / 100,
    position,
  };
}
