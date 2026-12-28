"use client";

/**
 * components/dashboard/listings/PriceReviewNote.tsx
 *
 * How long the listing has been on the market against what is typical
 * there, its price against the value range, and what it asked before. Past the
 * typical figure, or the day the agency set, it is marked for a review of the
 * price; what the price should be is left to the agent.
 */

import { daysOnMarket, priceReview, type Listing, type TypicalDays } from "../../../lib/listings";
import { settingsOf } from "../../../lib/opportunitySettings";
import type { PresentedValuation } from "../../../lib/presentedValuation";
import { pricesSince } from "../../../lib/priceHistory";
import { placeInRange, valueRange } from "../../../lib/valuationRange";
import { useAgency } from "../agency/AgencyProvider";
import type { ListingMarket } from "../agency/useListingMarket";
import { Card, Notice, SecondaryButton, StatGrid, StatTile } from "../cards";
import { DataTag } from "../states";
import { COLORS, TYPE } from "../theme";
import { SourceNote, formatCurrency } from "../ui";
import { AmountField, DAYS_RULE } from "./fields";
import { dayText, daysText } from "./listingText";
import type { PatchListing } from "./useListingDesk";

const BODY = { ...TYPE.body, color: COLORS.ink } as const;

interface PriceReviewNoteProps {
  listing: Listing;
  market: ListingMarket;
  /** The valuation the listing is presented from. */
  presented: PresentedValuation | null;
  today: string;
  onPatch: PatchListing;
  /** Opens the listing's details, where its dates are. */
  onEdit: () => void;
}

const sentence = (days: number, typical: TypicalDays): string => `${daysText(days)} on market, local typical ${typical.days} (${typical.basis}).`;

/** What a national report found, said as that and no more. Its own words are about asking prices, not days on market here. */
const NATIONAL_NOTE = "Homes that closed around their fourth week sold for 1.8% more, against asking price, than the average comparable home sold in the same period. Realtor.com report, June 11, 2026. This is a national pattern, not a prediction for this home.";

/** The list price beside the value range, and every price it had while on the market. */
function Prices({ listing, presented }: Pick<PriceReviewNoteProps, "listing" | "presented">) {
  const value = presented === null ? null : valueRange(presented.content);
  const range = value?.status === "ok" ? value.range : null;
  const history = pricesSince(listing.priceHistory ?? [], listing.listedOn);
  return (
    <>
      <StatGrid label="List price" minWidth={150}>
        <StatTile label="List price" detail={listing.listPrice !== null && range !== null ? placeInRange(listing.listPrice, range) : undefined}>{listing.listPrice === null ? "Not set" : formatCurrency(listing.listPrice)}</StatTile>
        <StatTile label="Value range" detail={presented === null || range === null ? "Finish a valuation to see it" : `${range.count} sales, ${presented.status.kind === "draft" ? "not approved yet" : `approved ${dayText(presented.status.on)}`}${presented.status.kind === "outdated" ? ", changed since" : ""}`}>{range === null ? "Not known" : `${formatCurrency(range.low)} to ${formatCurrency(range.high)}`}</StatTile>
      </StatGrid>
      <div>
        <h4 className="mb-1" style={{ ...TYPE.subTitle, color: COLORS.ink }}>Price history</h4>
        {history.length === 0 ? <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>No price changes are on file. From now on, each change you save is kept here with its date.</p> : (
          <ul style={BODY}>
            {[...history].reverse().map(({ id, on, price }) => <li key={id} className="tabular-nums py-0.5">{formatCurrency(price)}, {on === null ? "before changes were kept, date not known" : `saved ${dayText(on)}`}</li>)}
          </ul>
        )}
      </div>
    </>
  );
}

function Reading({ listing, market, today, onEdit }: Omit<PriceReviewNoteProps, "onPatch" | "presented">) {
  const { staleAfterDays } = settingsOf(useAgency().opportunitySettings);
  const review = priceReview(listing, market.typical, today, staleAfterDays);
  if (review.status === "not_active") return <p style={BODY}>The comparison starts once the listing is active.</p>;
  if (review.status === "review") {
    return (
      <Notice tone="warning" title="Review price">
        <p>{review.typical === null ? `${daysText(review.days)} on market. The local typical figure is not known.` : sentence(review.days, review.typical)} {review.isPastTypical ? "It has been listed longer than is typical here" : `It has been listed for ${daysText(staleAfterDays)} or more`}, so the list price is worth going over with your client.</p>
        <p className="mt-2">{NATIONAL_NOTE}</p>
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

export default function PriceReviewNote({ listing, market, presented, today, onPatch, onEdit }: PriceReviewNoteProps) {
  const { typical } = market;
  const isActive = listing.stage === "active";
  const days = isActive ? daysOnMarket(listing, today) : null;
  return (
    <Card title="Price review" titleId="price-review-title" description="Days on market against the local typical figure, and the list price against your valuation.">
      <div className="flex flex-col gap-4">
        <StatGrid label="Days on market" minWidth={150}>
          <StatTile label="This listing" detail={isActive ? "Days on market" : undefined}>{!isActive ? "Not active" : days === null ? "Not known" : days.toLocaleString("en-US")}</StatTile>
          <StatTile label="Local typical" detail={typical?.basis} tag={typical?.kind === "sample" ? <DataTag kind="Sample data" /> : undefined}>
            {typical !== null ? typical.days.toLocaleString("en-US") : market.isLoading ? "Loading" : "Not known"}
          </StatTile>
        </StatGrid>
        <Reading listing={listing} market={market} today={today} onEdit={onEdit} />
        <Prices listing={listing} presented={presented} />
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
