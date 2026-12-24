/**
 * lib/rentEstimate.ts
 *
 * The rent the account service last estimated for a home. It comes with every
 * lookup and is kept as a history, so the newest entry is today's estimate.
 */

import type { RentalTrend } from "./api/client";

export interface RentEstimate {
  /** Whole dollars a month, as every rent box and slider works. */
  value: number;
  asOf: string;
}

/** Null when no estimate has come in: a rent is never made up. */
export function latestRentEstimate(trend: Pick<RentalTrend, "points"> | undefined): RentEstimate | null {
  const newest = (trend?.points ?? []).reduce<RentalTrend["points"][number] | null>(
    (latest, point) => (point.monthly_rent > 0 && (latest === null || point.recorded_at > latest.recorded_at) ? point : latest),
    null,
  );
  return newest === null ? null : { value: Math.round(newest.monthly_rent), asOf: newest.recorded_at };
}
