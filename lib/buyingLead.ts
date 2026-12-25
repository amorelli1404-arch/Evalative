/**
 * lib/buyingLead.ts
 *
 * From which year buying is ahead of renting, and for how long. Money a
 * renter keeps invested grows faster every year, so after many years renting
 * can be ahead again: the sentence then says both.
 */

export interface BuyingLead {
  /** The first year buying is ahead. Null when it never is. */
  from: number | null;
  /** The first later year in which renting is ahead again. Null when it is not. */
  until: number | null;
}

export function findBuyingLead(isBuyingAhead: (year: number) => boolean, maxYears: number): BuyingLead {
  const ahead = Array.from({ length: maxYears }, (_, index) => isBuyingAhead(index + 1));
  const first = ahead.indexOf(true);
  if (first < 0) return { from: null, until: null };
  const end = ahead.indexOf(false, first);
  return { from: first + 1, until: end < 0 ? null : end + 1 };
}

export function buyingLeadSentence({ from, until }: BuyingLead, maxYears: number): string {
  if (from === null) return `Buying does not pull ahead of renting within ${maxYears} years at these figures.`;
  const start = from === 1 ? "Buying is ahead from the first year" : `Buying pulls ahead of renting from year ${from}`;
  return until === null ? `${start}.` : `${start}, but renting is ahead again from year ${until}.`;
}
