/**
 * lib/listingActions.ts
 *
 * What an active listing asks for next, each step with the reason and the
 * figures behind it: an open offer, a seller update that is due, a price or a
 * marketing review, and similar homes that ask less than before. Every rule
 * can be checked by hand. Nothing says what a change of price would bring.
 */

import { WEEK_DAYS, openOffers, type BuyerActivity } from "./buyerActivity";
import { formatChartValue } from "./chartScale";
import { daysText } from "./daysText";
import { daysOnMarket, type Listing, type PriceReview, type TypicalDays } from "./listings";
import { countsSinceListed } from "./recordedActivity";
import type { CompetingHomes } from "./similarHomes";
import { formatAsOf } from "./sourceMeta";

export type ListingActionKind = "offer" | "update" | "price" | "marketing" | "reduced";

export interface ListingAction {
  kind: ListingActionKind;
  title: string;
  /** Why, with the figures, their days and where they come from. */
  reason: string;
  /** What it becomes as the listing's next task. */
  task: string;
  /** The day it has to be done by, where there is one. */
  dueOn: string | null;
}

export interface ListingActionInput {
  listing: Listing;
  /** From priceReview (lib/listings.ts), the only rule for a price review. */
  review: PriceReview;
  /** The day on the market from which the agency marks a listing (lib/opportunitySettings.ts). */
  staleAfterDays: number;
  /** From competingHomes (lib/similarHomes.ts); null while they cannot be told. */
  competing: CompetingHomes | null;
  /** The agency's own number of days without an inquiry, showing or offer. Null or left out: no marketing review. */
  quietAfterDays?: number | null;
  /** YYYY-MM-DD */
  today: string;
}

const dayText = (day: string): string => formatAsOf(day) ?? day;
const money = (value: number): string => formatChartValue(value, "currency");
const daysSince = (day: string, today: string): number | null => daysOnMarket({ listedOn: day }, today);
const newest = (days: readonly string[]): string | null => [...days].sort().pop() ?? null;

export const typicalText = (days: number, typical: TypicalDays): string => `${daysText(days)} on market, local typical ${typical.days} (${typical.basis}).`;

// ---------------------------------------------------------------------------
// The rules, for one listing. Null while there is nothing to do.
// ---------------------------------------------------------------------------

/** Open offers, the one to be answered first in front and those without a day last. */
export const offersToAnswer = ({ stage, activity = [] }: Pick<Listing, "stage" | "activity">): BuyerActivity[] =>
  (stage !== "active" ? [] : openOffers(activity).sort((a, b) => (a.answerBy ?? "9999").localeCompare(b.answerBy ?? "9999") || a.on.localeCompare(b.on)));

export interface UpdateDue {
  /** The day of the last seller update; null when none was prepared. */
  lastOn: string | null;
  /** Days since then, or on the market. */
  days: number;
}

/** A week after the last seller update, or after a week on the market without one. */
export function updateDue({ stage, listedOn, sellerUpdates = [] }: Pick<Listing, "stage" | "listedOn" | "sellerUpdates">, today: string): UpdateDue | null {
  if (stage !== "active") return null;
  const lastOn = newest(sellerUpdates.map(({ on }) => on));
  const days = daysOnMarket({ listedOn: lastOn ?? listedOn }, today);
  return days === null || days < WEEK_DAYS ? null : { lastOn, days };
}

export interface QuietListing {
  /** Days without an inquiry, showing or offer on record. */
  days: number;
  /** The last one; null when there was none since it was listed. */
  lastOn: string | null;
}

/** Without a record of anything it stays unknown: an agency that records nothing is not told that its listings are quiet. */
export function quietListing({ stage, listedOn, activity = [], quietOn }: Pick<Listing, "stage" | "listedOn" | "activity" | "quietOn">, quietAfterDays: number | null | undefined, today: string): QuietListing | null {
  const isRecorded = activity.length > 0 || quietOn !== undefined;
  if (stage !== "active" || listedOn === null || typeof quietAfterDays !== "number" || !isRecorded || openOffers(activity).length > 0) return null;
  const lastOn = newest(activity.map(({ on }) => on).filter((on) => on >= listedOn && on <= today));
  const days = daysSince(lastOn ?? listedOn, today);
  return days === null || days < quietAfterDays ? null : { days, lastOn };
}

// ---------------------------------------------------------------------------
// The steps
// ---------------------------------------------------------------------------

function offerAction({ listing, today }: ListingActionInput): ListingAction[] {
  const offers = offersToAnswer(listing);
  const [first] = offers;
  if (first === undefined) return [];
  const amount = first.amount === undefined ? "" : ` of ${money(first.amount)}`;
  const answer = first.answerBy === undefined ? "No day to answer it by is entered." : first.answerBy < today ? `It was to be answered by ${dayText(first.answerBy)}.` : `Answer it by ${dayText(first.answerBy)}.`;
  const rest = offers.length === 1 ? "" : ` ${offers.length} offers are open in all.`;
  return [{ kind: "offer", title: offers.length === 1 ? "Answer the open offer" : "Answer the open offers", reason: `The offer${amount} from ${dayText(first.on)} is open. ${answer}${rest}`, task: offers.length === 1 ? "Answer the open offer" : `Answer ${offers.length} open offers`, dueOn: first.answerBy ?? null }];
}

function updateAction({ listing, today }: ListingActionInput): ListingAction[] {
  const due = updateDue(listing, today);
  if (due === null) return [];
  const reason = due.lastOn === null ? `On the market for ${daysText(due.days)}, and no seller update has been prepared.` : `The last one was prepared on ${dayText(due.lastOn)}, ${daysText(due.days)} ago.`;
  return [{ kind: "update", title: "Prepare the seller update", reason, task: "Prepare the seller update", dueOn: null }];
}

/** Showings without an offer are part of the evidence, never a rule of their own. */
function showingsText(listing: Listing, today: string): string {
  const counts = countsSinceListed(listing, today);
  if (counts === null || counts.showing === 0 || counts.offer > 0) return "";
  return ` ${counts.showing} ${counts.showing === 1 ? "showing" : "showings"} and no offer recorded since it was listed.`;
}

function priceAction({ listing, review, staleAfterDays, today }: ListingActionInput): ListingAction[] {
  if (review.status !== "review") return [];
  const { days, typical, isPastTypical } = review;
  const measured = typical === null ? `${daysText(days)} on market. The local typical figure is not known.` : typicalText(days, typical);
  const why = isPastTypical ? "It has been listed longer than is typical here" : `It has been listed for ${daysText(staleAfterDays)} or more`;
  return [{ kind: "price", title: "Review price", reason: `${measured} ${why}, so the list price is worth going over with your client.${showingsText(listing, today)}`, task: "Review the price with your client", dueOn: null }];
}

function reducedAction({ competing }: ListingActionInput): ListingAction[] {
  const current = competing?.current ?? [];
  const cuts = current.flatMap(({ cut }) => (cut === null ? [] : [cut]));
  if (competing === null || competing.asOf === null || cuts.length === 0) return [];
  const seenOn = newest(cuts.flatMap((cut) => (cut.seenOn === null ? [] : [cut.seenOn])));
  const seen = seenOn === null ? "The files name a higher original price, not the day it was lowered." : `The latest was in the file of ${dayText(seenOn)}.`;
  return [{
    kind: "reduced", title: "Compare your list price with similar homes",
    reason: `${cuts.length} of ${current.length} similar ${current.length === 1 ? "home" : "homes"} for sale in your imported files ${cuts.length === 1 ? "asks" : "ask"} less than before. ${seen} The files last had them for sale on ${dayText(competing.asOf)}.`,
    task: "Compare the list price with similar homes that lowered theirs", dueOn: null,
  }];
}

function marketingAction({ listing, quietAfterDays, today }: ListingActionInput): ListingAction[] {
  const quiet = quietListing(listing, quietAfterDays, today);
  if (quiet === null) return [];
  const last = quiet.lastOn === null ? "since it was listed" : `since ${dayText(quiet.lastOn)}`;
  return [{ kind: "marketing", title: "Review the marketing", reason: `No inquiry, showing or offer recorded ${last}, ${daysText(quiet.days)} ago. Your agency marks a listing after ${daysText(quietAfterDays ?? quiet.days)}. Look at the photos, the description and where it is advertised.`, task: "Review the photos, description and advertising", dueOn: null }];
}

/** The steps of one listing, what somebody is waiting for in front. Only for an active one. */
export function listingActions(input: ListingActionInput): ListingAction[] {
  if (input.listing.stage !== "active") return [];
  return [offerAction, updateAction, priceAction, marketingAction, reducedAction].flatMap((rule) => rule(input));
}
