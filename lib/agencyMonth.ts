/**
 * lib/agencyMonth.ts
 *
 * An agency's month in three counts, for its owner, each from a date that is
 * on the record:
 *
 *   valuations approved     the day of the last approval
 *   presentations created   that same day, because approving makes the
 *                           presentation, or the day one was started on a
 *                           listing whose property has none from a valuation
 *   listings won            the day the listing agreement was signed
 *
 * What has no date, or one that cannot be right, is not put in a month; it
 * is counted apart and said.
 * Records that were removed count nowhere.
 *
 * And what the agency made, from the deals and costs its owners entered. That
 * is the calculation of the Agent profit page (lib/profit/agentProfit.ts)
 * over these two months; nothing is worked out again here.
 */

import { isBeforeSigning, type Listing } from "./listings";
import { profitBook, profitReport } from "./profit/agentProfit";
import { periodOf } from "./profit/periods";
import type { AgentRef, ProfitRecords } from "./profit/types";
import type { Valuation } from "./valuations";

export interface MonthCounts {
  approved: number;
  presentations: number;
  won: number;
}

export interface AgencyMonth {
  /** For example "December 2026". */
  title: string;
  /** The month before, for example "November". */
  beforeName: string;
  now: MonthCounts;
  before: MonthCounts;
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

/** YYYY-MM */
const monthOf = (day: string): string => day.slice(0, 7);
const nameOf = (month: string, options: Intl.DateTimeFormatOptions): string => new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-US", { ...options, timeZone: "UTC" });

function monthBefore(month: string): string {
  const [year, number] = month.split("-").map(Number);
  return new Date(Date.UTC(year, number - 2, 1)).toISOString().slice(0, 7);
}

/** Listings with a presentation of their own. One from a valuation takes its place. */
function startedOnListing(listings: readonly Listing[], valuations: readonly Valuation[]): Listing[] {
  const valued = new Set(valuations.flatMap(({ approval }) => (approval === null ? [] : [approval.content.propertyId])));
  return listings.filter(({ presentation, propertyId }) => presentation !== "none" && !valued.has(propertyId));
}

function countsIn(month: string, listings: readonly Listing[], valuations: readonly Valuation[], today: string): MonthCounts {
  const isIn = (day: string | null): boolean => day !== null && day <= today && monthOf(day) === month;
  const approved = valuations.filter(({ approval }) => isIn(approval?.on ?? null)).length;
  return {
    approved,
    presentations: approved + startedOnListing(listings, valuations).filter(({ presentationOn }) => isIn(presentationOn)).length,
    won: listings.filter((listing) => !isBeforeSigning(listing) && isIn(listing.signedOn)).length,
  };
}

/** `today` is YYYY-MM-DD where the owner is. */
export function agencyMonth(listings: readonly Listing[], valuations: readonly Valuation[], today: string): AgencyMonth {
  const month = monthOf(today);
  const before = monthBefore(month);
  const signed = listings.filter((listing) => !isBeforeSigning(listing));
  return {
    title: nameOf(month, { month: "long", year: "numeric" }),
    beforeName: nameOf(before, { month: "long" }),
    now: countsIn(month, listings, valuations, today),
    before: countsIn(before, listings, valuations, today),
    leftOut: {
      unsignedDay: signed.filter(({ signedOn }) => signedOn === null).length,
      notSignedYet: listings.filter((listing) => isBeforeSigning(listing) && listing.signedOn !== null).length,
      futureDay: signed.filter(({ signedOn }) => signedOn !== null && signedOn > today).length,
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
