/**
 * components/dashboard/market/supply.ts
 *
 * How many homes the agency's files have for sale in an area, how many sold
 * and how many ask less than before. A count below MIN_SAMPLE is null: it is
 * said to be too few, never shown as a figure.
 */

import { MIN_SAMPLE, areaKey, daysBefore, lastConfirmed, salesIn, type MarketRecord } from "../../../lib/marketRecords";
import { marketSnapshot } from "../../../lib/marketSnapshot";
import { CONFIRMED_DAYS, cutOf } from "../../../lib/similarHomes";

const SALES_MONTHS = 3;

export interface AreaSupply {
  area: string;
  /** For sale in a file of the last CONFIRMED_DAYS days. */
  forSale: number | null;
  /** How many ask less than they did, of the `loweredOf` whose earlier price is known. Null when those are too few. */
  lowered: number | null;
  loweredOf: number;
  /** The newest day a file had one of them for sale. */
  asOf: string | null;
  sales: { now: number | null; before: number | null; difference: number | null };
  periods: { from: string; to: string; beforeFrom: string; beforeTo: string };
  sources: string[];
}

const enough = (count: number): number | null => (count < MIN_SAMPLE ? null : count);

/** Without an earlier price nothing says whether it was lowered. A home that was confirmed asked the same in the file before. */
const hasEarlierPrice = ({ originalPrice, previousPrice, lastCut, confirmedOn }: MarketRecord): boolean =>
  [originalPrice, previousPrice, lastCut, confirmedOn].some((known) => known !== undefined);

export function areaSupply(records: readonly MarketRecord[], area: string, today: string): AreaSupply {
  const since = daysBefore(today, CONFIRMED_DAYS);
  const listed = records.filter((record) => record.kind === "asking" && areaKey(record.area) === areaKey(area) && lastConfirmed(record) >= since);
  const { sales, from, to, beforeFrom, beforeTo, sources } = marketSnapshot(records, area, SALES_MONTHS, today);
  const known = listed.filter(hasEarlierPrice);
  const soldBefore = salesIn(records, area, SALES_MONTHS, beforeTo);
  return {
    area, forSale: enough(listed.length),
    lowered: enough(known.length) === null ? null : known.filter((record) => cutOf(record) !== null).length,
    loweredOf: known.length,
    asOf: listed.map(lastConfirmed).sort().pop() ?? null,
    sales: { now: enough(sales.now), before: enough(sales.before), difference: sales.difference },
    periods: { from, to, beforeFrom, beforeTo },
    sources: Array.from(new Set([...listed.map(({ source }) => source), ...sources, ...soldBefore.map(({ source }) => source)].filter((source) => source !== ""))),
  };
}
