/**
 * lib/rentEstimate.ts
 *
 * The rent the account service last estimated for a home. It comes with every
 * lookup and is kept as a history, so the newest entry is today's estimate.
 */

import type { InvestmentMetrics, RentalTrend } from "./api/client";

export interface RentEstimate {
  value: number;
  asOf: string | null;
  /** 0-1; null when none was given. */
  confidence: number | null;
}

/**
 * The home's own estimate, in whole dollars a month as every rent box and slider works.
 * Null when none has come in: a rent is never made up.
 */
export function latestRentEstimate(trend: Pick<RentalTrend, "points"> | undefined): RentEstimate | null {
  const newest = (trend?.points ?? []).reduce<RentalTrend["points"][number] | null>(
    (latest, point) => (point.monthly_rent > 0 && (latest === null || point.recorded_at > latest.recorded_at) ? point : latest),
    null,
  );
  return newest === null ? null : { value: Math.round(newest.monthly_rent), asOf: newest.recorded_at, confidence: null };
}

type RentInMetrics = Pick<InvestmentMetrics, "monthly_rent_used" | "rent_estimate_as_of" | "rent_estimate_confidence">;

/**
 * The estimate a rent is checked against: the one the home's measures were
 * worked out with or, when they could not be worked out, the home's own.
 */
export function rentToCheckAgainst(metrics: RentInMetrics | undefined, own: RentEstimate | null): RentEstimate | null {
  if (metrics === undefined || !(metrics.monthly_rent_used > 0)) return own;
  return { value: metrics.monthly_rent_used, asOf: metrics.rent_estimate_as_of, confidence: metrics.rent_estimate_confidence };
}
