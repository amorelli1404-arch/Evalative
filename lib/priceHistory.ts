/**
 * lib/priceHistory.ts
 *
 * What a listing asked, and since when. A change is kept as it is saved
 * (lib/listings.ts); nothing is worked out backwards. A price from before
 * changes were kept has no day, and that is said.
 */

export interface PricePoint {
  /** The day, so a price corrected on the same day is one entry and not two. */
  id: string;
  /** YYYY-MM-DD; null for a price from before changes were kept. */
  on: string | null;
  price: number;
}

const UNDATED = "before";
const MAX_POINTS = 100;

const byDay = (a: PricePoint, b: PricePoint): number => (a.on ?? "").localeCompare(b.on ?? "");

/** The history with today's price in it. `before` is what was asked until now. */
export function withPrice(history: readonly PricePoint[], before: number | null, price: number | null, today: string): PricePoint[] {
  if (price === null || price === before) return [...history];
  const known: readonly PricePoint[] = history.length === 0 && before !== null ? [{ id: UNDATED, on: null, price: before }] : history;
  const earlier = known.filter(({ on }) => on !== today);
  // Put back on the same day: nothing changed.
  if (earlier[earlier.length - 1]?.price === price) return earlier;
  return [...earlier, { id: today, on: today, price }].slice(-MAX_POINTS);
}

/** The prices while it was on the market: the one it started with and every change since. */
export function pricesSince(history: readonly PricePoint[], listedOn: string | null): PricePoint[] {
  const sorted = [...history].sort(byDay);
  if (listedOn === null) return sorted;
  const start = sorted.reduce((found, { on }, index) => (on === null || on <= listedOn ? index : found), 0);
  return sorted.slice(start);
}

export function parsePriceHistory(raw: unknown, isDay: (value: unknown) => value is string, readPrice: (value: unknown) => number | null): PricePoint[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  return raw.flatMap((item: unknown): PricePoint[] => {
    const r = typeof item === "object" && item !== null ? (item as Record<string, unknown>) : {};
    const price = readPrice(r.price);
    const on = isDay(r.on) ? r.on : null;
    const id = on ?? UNDATED;
    if (price === null || (on === null && r.on !== null) || seen.has(id)) return [];
    seen.add(id);
    return [{ id, on, price }];
  }).sort(byDay).slice(-MAX_POINTS);
}
