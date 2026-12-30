/**
 * lib/listingEndings.ts
 *
 * The ways a listing can have ended without a sale, as far as its record
 * leaves them open. One that was never signed was not won, and nothing else:
 * as withdrawn it would count as a listing that failed to sell. One that was
 * signed was won, whatever came after.
 */

import { LISTING_ENDINGS, LISTING_ENDING_KEYS, isBeforeSigning, isOpenListing, type Listing, type ListingEnding } from "./listings";

export interface EndingOption {
  value: ListingEnding;
  label: string;
}

/**
 * `stage` is the one it had before it is ended here. Closed says nothing
 * about a signing, so without its day all are open. What is already chosen
 * stays a choice, or saving would quietly change it.
 */
export function endingsOffered({ stage, signedOn }: Pick<Listing, "stage" | "signedOn">, chosen: ListingEnding | undefined): EndingOption[] {
  const isNeverSigned = isBeforeSigning({ stage }) && signedOn === null;
  const isSigned = signedOn !== null || (isOpenListing({ stage }) && !isBeforeSigning({ stage }));
  return LISTING_ENDING_KEYS
    .filter((key) => key === chosen || (key === "lost" ? !isSigned : !isNeverSigned))
    .map((value) => ({ value, label: LISTING_ENDINGS[value] }));
}

/** Why there is only one, and how to get the others. */
export const endingsHint = (offered: readonly EndingOption[]): string | undefined =>
  offered.length > 1 ? undefined : "If it was signed, enter the day under \"Agreement signed\" first. Then you can choose withdrawn, expired or cancelled.";
