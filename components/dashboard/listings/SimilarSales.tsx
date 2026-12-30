"use client";

/**
 * components/dashboard/listings/SimilarSales.tsx
 *
 * How long similar homes nearby took to sell in the last year, from the
 * agency's own files, beside the days this listing has been on the market. It
 * says nothing about what a price would change. The "Review price" mark
 * goes by the median of the whole area (PriceReviewNote), not by this one.
 */

import { listedHome } from "../../../lib/buyerMatch";
import { daysOnMarket, type Listing } from "../../../lib/listings";
import { MIN_SAMPLE, sampleText } from "../../../lib/marketRecords";
import type { PropertyRecord } from "../../../lib/propertyRecords";
import { SIMILAR_RULE, similarDays, type HomeSubject, type SimilarDays } from "../../../lib/similarHomes";
import { useAgency } from "../agency/AgencyProvider";
import { Card, StatGrid, StatTile } from "../cards";
import type { PanelProps } from "../PremiumDashboard";
import { COLORS, TYPE } from "../theme";
import { SourceNote } from "../ui";
import { dayText, daysText } from "./listingText";
import { BODY, MissingFacts, NoMarketRecords, PropertyMissing } from "./marketParts";

const Unknown = ({ children }: { children: string }) => <span style={{ ...TYPE.subTitle, color: COLORS.inkMuted }}>{children}</span>;

/** Only an active listing is counting its days. */
function OwnDays({ listing, today }: { listing: Listing; today: string }) {
  const days = listing.stage === "active" ? daysOnMarket(listing, today) : null;
  const why = listing.stage === "active" ? "Enter the day it was listed under Edit details." : "Counted while the listing is active.";
  return (
    <StatTile label="This listing so far" detail={days === null ? why : `Since ${dayText(listing.listedOn ?? today)}. Still for sale, so its days go on. The homes that sold have finished theirs.`}>
      {days === null ? <Unknown>Not counted</Unknown> : daysText(days)}
    </StatTile>
  );
}

function leftOutText(count: number): string {
  if (count === 0) return "";
  return count === 1 ? " 1 more similar sale is left out: your files do not give its size or its days." : ` ${count} more similar sales are left out: your files do not give their size or their days.`;
}

function Days({ listing, today, similar }: { listing: Listing; today: string; similar: SimilarDays }) {
  const { figure, leftOut, sources } = similar;
  return (
    <div className="flex flex-col gap-4">
      <StatGrid label="Days on market" minWidth={240}>
        <StatTile label="Similar homes that sold, median" detail={figure.value === null ? `${sampleText(figure)}. It takes ${MIN_SAMPLE} to show a median.` : `${sampleText(figure)}.`}>
          {figure.value === null ? <Unknown>Too few sales</Unknown> : daysText(figure.value)}
        </StatTile>
        <OwnDays listing={listing} today={today} />
      </StatGrid>
      <p className="max-w-3xl" style={BODY}>{SIMILAR_RULE}</p>
      <SourceNote>{sources.length > 0 && `Source: ${sources.map((source) => source || "source not named").join(", ")}. `}Sales of the last 12 months in your files, which may not be every sale nearby.{leftOutText(leftOut)}</SourceNote>
    </div>
  );
}

interface SimilarSalesProps extends Pick<PanelProps, "onNavigate"> {
  listing: Listing;
  record: PropertyRecord | null;
  today: string;
}

export default function SimilarSales({ listing, record, today, onNavigate }: SimilarSalesProps) {
  const { marketRecords, valuations, isSample } = useAgency();
  const home = listedHome(listing, record, valuations);
  const compare = (subject: HomeSubject) => {
    const similar = similarDays(marketRecords, subject, today);
    return similar === null
      ? <MissingFacts missing={["living area"]} purpose="to see how long similar homes took to sell" listing={listing} onNavigate={onNavigate} />
      : <Days listing={listing} today={today} similar={similar} />;
  };
  return (
    <Card title="How long similar homes took to sell" titleId="similar-sales-title" tag={isSample ? "Sample data" : undefined}>
      {marketRecords.length === 0 ? <NoMarketRecords onNavigate={onNavigate}>Import sold homes from your MLS to see how many days similar homes nearby were on the market.</NoMarketRecords>
        : home === null ? <PropertyMissing /> : compare(home)}
    </Card>
  );
}
