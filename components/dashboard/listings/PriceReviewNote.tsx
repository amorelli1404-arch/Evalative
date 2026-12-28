"use client";

/**
 * components/dashboard/listings/PriceReviewNote.tsx
 *
 * How long the listing has been on the market against what is typical
 * there. Past the typical figure it is marked for a review of the price; what
 * the price should be is left to the agent.
 */

import { daysOnMarket, priceReview, type Listing, type TypicalDays } from "../../../lib/listings";
import type { ListingMarket } from "../agency/useListingMarket";
import { Card, Notice, SecondaryButton, StatGrid, StatTile } from "../cards";
import { DataTag } from "../states";
import { COLORS, TYPE } from "../theme";
import { SourceNote } from "../ui";
import { AmountField, DAYS_RULE } from "./fields";
import { daysText } from "./listingText";
import type { PatchListing } from "./useListingDesk";

const BODY = { ...TYPE.body, color: COLORS.ink } as const;

interface PriceReviewNoteProps {
  listing: Listing;
  market: ListingMarket;
  today: string;
  onPatch: PatchListing;
  /** Opens the listing's details, where its dates are. */
  onEdit: () => void;
}

const sentence = (days: number, typical: TypicalDays): string => `${daysText(days)} on market, local typical ${typical.days} (${typical.basis}).`;

function Reading({ listing, market, today, onEdit }: Omit<PriceReviewNoteProps, "onPatch">) {
  const review = priceReview(listing, market.typical, today);
  if (review.status === "not_active") return <p style={BODY}>The comparison starts once the listing is active.</p>;
  if (review.status === "review") {
    return (
      <Notice tone="warning" title="Review price">
        <p>{sentence(review.days, review.typical)} It has been listed longer than is typical here, so the list price is worth going over with your client.</p>
      </Notice>
    );
  }
  if (review.status === "ok") return <p style={BODY}>{sentence(review.days, review.typical)} That is within the typical time.</p>;
  if (review.days !== null && market.isLoading) return <p role="status" style={BODY}>Loading the local typical days on market.</p>;
  const isUnread = review.days !== null && review.typical === null && market.hasFailed;
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <p className="min-w-0" style={BODY}>{isUnread ? "The local typical days on market could not be loaded. Reload the page to try again, or enter the figure from your MLS." : review.missing}</p>
      {review.days === null && <SecondaryButton onClick={onEdit}>Enter the date</SecondaryButton>}
    </div>
  );
}

export default function PriceReviewNote({ listing, market, today, onPatch, onEdit }: PriceReviewNoteProps) {
  const { typical } = market;
  const isActive = listing.stage === "active";
  const days = isActive ? daysOnMarket(listing, today) : null;
  return (
    <Card title="Price review" titleId="price-review-title" description="Days on market against the local typical figure.">
      <div className="flex flex-col gap-4">
        <StatGrid label="Days on market" minWidth={150}>
          <StatTile label="This listing" detail={isActive ? "Days on market" : undefined}>{!isActive ? "Not active" : days === null ? "Not known" : days.toLocaleString("en-US")}</StatTile>
          <StatTile label="Local typical" detail={typical?.basis} tag={typical?.kind === "sample" ? <DataTag kind="Sample data" /> : undefined}>
            {typical !== null ? typical.days.toLocaleString("en-US") : market.isLoading ? "Loading" : "Not known"}
          </StatTile>
        </StatGrid>
        <Reading listing={listing} market={market} today={today} onEdit={onEdit} />
        <div className="no-print max-w-sm">
          <AmountField
            label="Typical days on market (optional)"
            value={listing.typicalDaysEntered}
            rule={DAYS_RULE}
            hint={market.source === null ? "From your MLS." : "From your MLS. Used in place of the looked-up figure until you clear it."}
            onCommit={(typicalDaysEntered) => onPatch(() => ({ typicalDaysEntered }), "Typical days on market saved.")}
          />
        </div>
        {typical?.kind === "lookup" && market.source !== null && <SourceNote>Source: {market.source}.</SourceNote>}
      </div>
    </Card>
  );
}
