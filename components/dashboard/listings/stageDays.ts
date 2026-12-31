/**
 * components/dashboard/listings/stageDays.ts
 *
 * The day that belongs to each stage and what changes with it, so that every
 * way to move a listing asks for the same day and stores the same thing. A day
 * nobody knows stays empty: it is never filled in.
 */

import { LISTING_DATES, isOpenListing, listingErrors, type Listing, type ListingDate, type ListingEnding, type ListingStage } from "../../../lib/listings";
import type { ListingChange, ListingDraft } from "./useListingDesk";

export const STAGE_DAY: Record<ListingStage, ListingDate | null> = { lead: null, appointment: "appointmentOn", signed: "signedOn", active: "listedOn", under_contract: "contractOn", closed: "closesOn" };

/** Only an appointment can lie ahead: the rest is asked once it has happened. */
export const canBeAhead = (stage: ListingStage): boolean => stage === "appointment";

/** Whether moving there has to ask. A listing that goes back on the market may start counting again, and a planned closing is not yet the real one. */
export function asksForDay(listing: Listing, stage: ListingStage, today: string): boolean {
  const key = STAGE_DAY[stage];
  if (key === null) return false;
  if (stage === "closed") return true;
  const day = listing[key];
  return day === null || (stage === "active" && (day > today || !isOpenListing(listing)));
}

/** The day the question opens with. One that is still to come has not happened, so it is not offered as the answer. */
export function knownDay(listing: Listing, stage: ListingStage, today: string): string | null {
  const key = STAGE_DAY[stage];
  const day = key === null ? null : listing[key];
  return day !== null && day > today && !canBeAhead(stage) ? null : day;
}

/** What is wrong with a typed day, or undefined. */
export function dayProblem(listings: readonly Listing[], listing: Listing, stage: ListingStage, day: string | null, today: string): string | undefined {
  const key = STAGE_DAY[stage];
  if (key === null) return undefined;
  if (day === null) return "Enter the day, or choose \"I don't know the day\".";
  if (day > today && !canBeAhead(stage)) return "This day is still to come. Enter the day it happened.";
  return listingErrors(listings, { ...listing, stage, [key]: day }, listing.id, today)[key];
}

/** The change that moves a listing on, with its day where one was asked for. How it ended goes with it: it is open again, or it sold. */
export function stageChange(listing: Listing, stage: ListingStage, day?: string | null): ListingChange {
  const key = STAGE_DAY[stage];
  return {
    stage,
    ...(!isOpenListing(listing) && { endedAs: undefined, endedOn: undefined, ...(stage !== "closed" && stage !== "under_contract" && { contractOn: null }) }),
    ...(key !== null && day !== undefined && { [key]: day }),
  };
}

/** The change that ends a listing without a sale. There is no closing then, and no contract that holds. */
export const endingChange = (endedAs: ListingEnding, day: string | null): Pick<ListingDraft, "stage" | "closesOn" | "contractOn" | "soldPrice" | "endedAs" | "endedOn"> =>
  ({ stage: "closed", closesOn: null, contractOn: null, soldPrice: undefined, endedAs, endedOn: day ?? undefined });

export const dayLabel = (stage: ListingStage): string => (stage === "closed" ? "Closed on" : LISTING_DATES[STAGE_DAY[stage] ?? "appointmentOn"]);
