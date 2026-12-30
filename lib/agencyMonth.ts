/**
 * lib/agencyMonth.ts
 *
 * An agency's month in three counts, for its owner, each from a date that is
 * on the record:
 *
 *   valuations approved     the day of the first approval, so approving one
 *                           again never changes a month that is over
 *   presentations created   that same day, because approving makes the
 *                           presentation, or the day one was started on a
 *                           listing whose property has none from a valuation
 *   listings won            the day the listing agreement was signed
 *
 * The days are read as on the page Agency performance (lib/agencyResults.ts).
 *
 * What has no date, or one that cannot be right, is not put in a month; it
 * is counted apart and said.
 * Records that were removed count nowhere.
 *
 * And what the agency made, from the deals and costs its owners entered. That
 * is the calculation of the Agent profit page (lib/profit/agentProfit.ts)
 * over these two months; nothing is worked out again here.
 */

import { approvedDay, isDayIn, signedDay, type Gap } from "./agencyResults";
import type { Listing } from "./listings";
import { profitBook, profitReport } from "./profit/agentProfit";
import { isIn, periodOf, type Period } from "./profit/periods";
import type { AgentRef, ProfitRecords } from "./profit/types";
import type { Valuation } from "./valuations";

export interface MonthCounts {
  approved: number;
  presentations: number;
  won: number;
}

/** What the counts are made of. */
export interface MonthRecords {
  approved: Valuation[];
  /** Started on a listing, beside those that came with the approved valuations. */
  startedOnListing: Listing[];
  won: Listing[];
}

export interface AgencyMonth {
  /** For example "December 2026". */
  title: string;
  /** The month before, for example "November". */
  beforeName: string;
  now: MonthCounts;
  before: MonthCounts;
  /** The records behind `now`. */
  records: MonthRecords;
  /** What is in no month, and why. */
  leftOut: {
    /** Signed listings without the day of the agreement. */
    unsignedDay: number;
    /** Leads and appointments that have the day of an agreement. */
    notSignedYet: number;
    /** Signed listings with a day still to come. */
    futureDay: number;
    /** Presentations started on a listing before their day was kept. */
    undatedPresentations: number;
  };
}

/** Listings with a presentation of their own. One from a valuation takes its place. */
function startedOnListing(listings: readonly Listing[], valuations: readonly Valuation[]): Listing[] {
  const valued = new Set(valuations.flatMap(({ approval }) => (approval === null ? [] : [approval.content.propertyId])));
  return listings.filter(({ presentation, propertyId }) => presentation !== "none" && !valued.has(propertyId));
}

function recordsIn(month: Period, listings: readonly Listing[], valuations: readonly Valuation[], today: string): MonthRecords {
  return {
    approved: valuations.filter((valuation) => isDayIn(month, approvedDay(valuation, today))),
    startedOnListing: startedOnListing(listings, valuations).filter(({ presentationOn }) => presentationOn !== null && presentationOn <= today && isIn(month, presentationOn)),
    won: listings.filter((listing) => isDayIn(month, signedDay(listing, today))),
  };
}

const countsOf = ({ approved, startedOnListing: started, won }: MonthRecords): MonthCounts => ({ approved: approved.length, presentations: approved.length + started.length, won: won.length });

/** `today` is YYYY-MM-DD where the owner is. */
export function agencyMonth(listings: readonly Listing[], valuations: readonly Valuation[], today: string): AgencyMonth {
  const [month, before] = [periodOf("month", today), periodOf("month", today, -1)];
  const records = recordsIn(month, listings, valuations, today);
  const gaps = listings.map((listing) => signedDay(listing, today));
  const withGap = (gap: Gap): number => gaps.filter((day) => day !== null && "gap" in day && day.gap === gap).length;
  return {
    title: month.title,
    beforeName: before.title.split(" ")[0],
    now: countsOf(records),
    before: countsOf(recordsIn(before, listings, valuations, today)),
    records,
    leftOut: {
      unsignedDay: withGap("signedDay"),
      notSignedYet: withGap("signedStage"),
      futureDay: withGap("signedFuture"),
      undatedPresentations: startedOnListing(listings, valuations).filter(({ presentationOn }) => presentationOn === null).length,
    },
  };
}

/** A month's agency profit in cents, and how much there is behind it. */
export interface MonthProfit {
  profit: number;
  /** Deals with nothing missing: the ones in the amount. */
  deals: number;
  /** Deals that closed and are left out, because something is missing. */
  incomplete: number;
  /** Costs put down to agents that fell in the month. */
  costs: number;
}

export interface AgencyMonthProfit {
  now: MonthProfit;
  before: MonthProfit;
}

export function agencyMonthProfit(records: ProfitRecords, team: readonly AgentRef[], today: string): AgencyMonthProfit {
  const book = profitBook(records, team);
  const monthAt = (steps: number): MonthProfit => {
    const { profit, deals, incomplete, costDays } = profitReport(book, periodOf("month", today, steps), today);
    return { profit, deals: deals.length, incomplete: incomplete.length, costs: costDays.length };
  };
  return { now: monthAt(0), before: monthAt(-1) };
}
