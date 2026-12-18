/**
 * lib/sellingSpeed.ts
 *
 * How long the comparable listings have been for sale, counted against the
 * same fast and slow marks the market reading uses (MARKET_RULES in
 * lib/marketInterpretation.ts). A listing that does not report its days on
 * market is left out rather than assumed.
 */

export interface SellingSpeedRules {
  /** At or under this many days counts as selling quickly. */
  fastSaleDays: number;
  /** At or over this many days counts as selling slowly. */
  slowSaleDays: number;
}

export interface SellingSpeedSummary {
  /** Listings that report days on market. */
  count: number;
  fastCount: number;
  betweenCount: number;
  slowCount: number;
  shortest: number;
  longest: number;
}

export function summarizeSellingSpeed(daysOnMarket: readonly (number | null)[], rules: SellingSpeedRules): SellingSpeedSummary | null {
  const days = daysOnMarket.filter((value): value is number => value !== null && value >= 0);
  if (days.length === 0) return null;
  const fastCount = days.filter((value) => value <= rules.fastSaleDays).length;
  const slowCount = days.filter((value) => value >= rules.slowSaleDays).length;
  return {
    count: days.length,
    fastCount,
    slowCount,
    betweenCount: days.length - fastCount - slowCount,
    shortest: Math.min(...days),
    longest: Math.max(...days),
  };
}
