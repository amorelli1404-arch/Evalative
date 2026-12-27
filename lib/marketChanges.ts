/**
 * lib/marketChanges.ts
 *
 * What the file imported last brought that the ones before it did not have:
 * sales, homes newly for sale, price changes, listings that ended, and the
 * medians it moved. The same file again brings nothing (lib/marketImport.ts
 * leaves out what is there already), so it changes nothing here either.
 */

import { TYPICAL_MONTHS, areaFigures, areaKey, areasOf, importsOf, type AreaFigures, type MarketFigure, type MarketImport, type MarketRecord } from "./marketRecords";

export type MedianKey = "price" | "pricePerSqft" | "days";

export interface MovedMedian {
  area: string;
  key: MedianKey;
  /** Both rest on enough sales. */
  before: MarketFigure & { value: number };
  now: MarketFigure & { value: number };
}

export interface MarketChanges {
  /** The file imported last. */
  file: MarketImport;
  /** The one before it; null when it was the first, or nothing of it is left. */
  previousFile: MarketImport | null;
  /** The last sale first. */
  sales: MarketRecord[];
  listings: MarketRecord[];
  /** Homes for sale whose price is not what the file before had. */
  priceChanges: (MarketRecord & { previousPrice: number })[];
  ended: MarketRecord[];
  medians: MovedMedian[];
}

const MEDIAN_KEYS: readonly MedianKey[] = ["price", "pricePerSqft", "days"];
const hasValue = (figure: MarketFigure): figure is MarketFigure & { value: number } => figure.value !== null;
const isRepriced = (record: MarketRecord): record is MarketRecord & { previousPrice: number } => record.previousPrice !== undefined && record.previousPrice !== record.price;

function movedMedians(before: AreaFigures, now: AreaFigures): MovedMedian[] {
  return MEDIAN_KEYS.flatMap((key) => {
    const [was, is] = [before[key], now[key]];
    return hasValue(was) && hasValue(is) && was.value !== is.value ? [{ area: now.area, key, before: was, now: is }] : [];
  });
}

/** Null without records. `areas` limits it to those; null is all of them. */
export function marketChanges(records: readonly MarketRecord[], areas: readonly string[] | null, today: string): MarketChanges | null {
  const [file, previousFile] = importsOf(records);
  if (file === undefined) return null;
  const wanted = areas === null ? null : new Set(areas.map(areaKey));
  const here = records.filter(({ area }) => wanted === null || wanted.has(areaKey(area)));
  const added = here.filter(({ importId }) => importId === file.importId);
  const earlier = here.filter(({ importId }) => importId !== file.importId);
  const sales = added.filter(({ kind }) => kind === "sold").sort((a, b) => (b.soldOn ?? "").localeCompare(a.soldOn ?? ""));
  const forSale = added.filter(({ kind }) => kind === "asking");
  return {
    file,
    previousFile: previousFile ?? null,
    sales,
    listings: forSale.filter(({ previousPrice }) => previousPrice === undefined),
    priceChanges: forSale.filter(isRepriced),
    ended: added.filter(({ kind }) => kind === "off"),
    // The same twelve months, once without the new file and once with it.
    medians: areasOf(sales).flatMap((area) => movedMedians(areaFigures(earlier, area, TYPICAL_MONTHS, today), areaFigures(here, area, TYPICAL_MONTHS, today))),
  };
}

export const changeCount = ({ sales, listings, priceChanges, ended, medians }: MarketChanges): number =>
  sales.length + listings.length + priceChanges.length + ended.length + medians.length;
