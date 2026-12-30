"use client";

/**
 * components/dashboard/listings/CompetingHomes.tsx
 *
 * The similar homes for sale nearby, from the agency's own files, against
 * this listing's list price. For the agent only: other brokers' homes are
 * never printed. A home no file has had lately stands apart, since it may
 * have sold.
 */

import { listedHome } from "../../../lib/buyerMatch";
import { isOpenListing, type Listing } from "../../../lib/listings";
import { mayBeListed, type MarketRecord } from "../../../lib/marketRecords";
import type { PropertyRecord } from "../../../lib/propertyRecords";
import { CONFIRMED_DAYS, SIMILAR_RULE, competingHomes, missingFacts, type CompetingHome, type CompetingHomes as Homes } from "../../../lib/similarHomes";
import { useAgency } from "../agency/AgencyProvider";
import { useAgencyProperties } from "../agency/useAgencyProperties";
import { Card } from "../cards";
import type { PanelProps } from "../PremiumDashboard";
import { COLORS } from "../theme";
import { DataTable, Disclosure, SourceNote, formatCurrency, useShowMore, type DataTableColumn } from "../ui";
import { dayText } from "./listingText";
import { BODY, MUTED, MissingFacts, NoMarketRecords, PropertyMissing } from "./marketParts";

const NOT_GIVEN = "Not given";

function againstText(price: number, listPrice: number | null): string {
  if (listPrice === null) return "No list price set";
  if (price === listPrice) return "The same";
  return `${formatCurrency(Math.abs(price - listPrice))} ${price > listPrice ? "more" : "less"}`;
}

function cutText({ cut }: CompetingHome): string | null {
  if (cut === null) return null;
  return cut.seenOn === null ? `First listed for ${formatCurrency(cut.from)}` : `Lowered: ${formatCurrency(cut.from)} until the file of ${dayText(cut.seenOn)}`;
}

function roomsText({ bedrooms, bathrooms }: MarketRecord): string {
  if (bedrooms === undefined && bathrooms === undefined) return NOT_GIVEN;
  return [bedrooms === undefined ? "beds not given" : `${bedrooms} bed`, bathrooms === undefined ? "baths not given" : `${bathrooms} bath`].join(", ");
}

function columnsFor(listPrice: number | null, isAlsoYours: (record: MarketRecord) => boolean): DataTableColumn<CompetingHome>[] {
  return [
    {
      key: "address", label: "Home", isRowHeader: true, minWidth: 180,
      cell: ({ record }) => (
        <span className="block min-w-0 break-words">
          {record.address}
          {isAlsoYours(record) && <span className="block" style={{ color: COLORS.moss }}>Also yours</span>}
        </span>
      ),
    },
    {
      key: "price", label: "Asking price", isNumeric: true, color: COLORS.ink,
      cell: (home) => <>{formatCurrency(home.record.price)}{cutText(home) !== null && <span className="block" style={{ color: COLORS.inkMuted }}>{cutText(home)}</span>}</>,
    },
    { key: "against", label: "Against your list price", isNumeric: true, cell: ({ record }) => againstText(record.price, listPrice) },
    { key: "size", label: "Sq ft", isNumeric: true, cell: ({ record }) => record.sqft?.toLocaleString("en-US") ?? NOT_GIVEN },
    { key: "rooms", label: "Rooms", cell: ({ record }) => roomsText(record) },
    { key: "days", label: "Days on market", isNumeric: true, cell: ({ record }) => record.daysOnMarket?.toLocaleString("en-US") ?? NOT_GIVEN },
    { key: "asOf", label: "For sale on", cell: ({ asOf }) => dayText(asOf) },
  ];
}

function sourcesOf(homes: readonly CompetingHome[]): string {
  return Array.from(new Set(homes.map(({ record }) => record.source || "source not named"))).join(", ");
}

function HomeTable({ caption, homes, columns }: { caption: string; homes: readonly CompetingHome[]; columns: DataTableColumn<CompetingHome>[] }) {
  const { shown, more } = useShowMore(homes);
  return (
    <div>
      <DataTable caption={caption} mobile="stack" columns={columns} rows={shown} rowKey={({ record }) => record.id} />
      {more}
    </div>
  );
}

function Lists({ homes: { current, unconfirmed, asOf }, columns }: { homes: Homes; columns: DataTableColumn<CompetingHome>[] }) {
  const all = [...current, ...unconfirmed];
  const isPartlyKnown = all.some(({ missing }) => missing.length > 0);
  return (
    <div className="flex flex-col gap-4">
      {current.length > 0
        ? <HomeTable caption="Similar homes for sale" homes={current} columns={columns} />
        : <p style={BODY}>No file of the last {CONFIRMED_DAYS} days has a similar home for sale nearby.</p>}
      {unconfirmed.length > 0 && (
        <Disclosure summary={`${unconfirmed.length.toLocaleString("en-US")} not confirmed in the last ${CONFIRMED_DAYS} days`}>
          <p className="mb-3 max-w-3xl" style={MUTED}>No newer file has {unconfirmed.length === 1 ? "this home" : "these homes"}, so {unconfirmed.length === 1 ? "it" : "they"} may have sold or been withdrawn. Import a new file to find out.</p>
          <HomeTable caption="Similar homes not confirmed lately" homes={unconfirmed} columns={columns} />
        </Disclosure>
      )}
      <p className="max-w-3xl" style={BODY}>{SIMILAR_RULE}{isPartlyKnown && " A home whose size or rooms are not given is in the list, because it cannot be ruled out."}</p>
      <SourceNote>{all.length > 0 && `Source: ${sourcesOf(all)}. `}{asOf !== null && `Newest: ${dayText(asOf)}. `}These are the homes in your files, not the whole market. This list is not printed.</SourceNote>
    </div>
  );
}

interface CompetingHomesProps extends Pick<PanelProps, "onNavigate"> {
  listing: Listing;
  record: PropertyRecord | null;
  today: string;
}

export default function CompetingHomes({ listing, record, today, onNavigate }: CompetingHomesProps) {
  const { marketRecords, valuations, listings, isSample } = useAgency();
  const { recordOf } = useAgencyProperties();
  const home = listedHome(listing, record, valuations);
  const homes = home === null ? null : competingHomes(marketRecords, home, today);
  const others = listings.filter((other) => other.id !== listing.id && isOpenListing(other)).flatMap(({ propertyId }) => recordOf(propertyId) ?? []);
  const columns = columnsFor(listing.listPrice, (listed) => others.some((other) => mayBeListed(other, listed)));
  return (
    <Card className="no-print" title="Homes this listing competes with" titleId="competing-homes-title" tag={isSample ? "Sample data" : undefined} description="Similar homes for sale nearby, the lowest price first.">
      {marketRecords.length === 0 ? <NoMarketRecords onNavigate={onNavigate}>Import homes for sale from your MLS to see what buyers can compare this one with.</NoMarketRecords>
        : home === null ? <PropertyMissing />
        : homes === null ? <MissingFacts missing={missingFacts(home)} purpose="to see which homes for sale are similar" listing={listing} onNavigate={onNavigate} />
        : <Lists homes={homes} columns={columns} />}
    </Card>
  );
}
