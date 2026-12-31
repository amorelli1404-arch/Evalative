"use client";

/**
 * components/dashboard/market/PastMedian.tsx
 *
 * Active listings that have been on the market longer than the local median:
 * the agency's own, then the homes for sale in the imported files. What to do
 * about it is left to the agent.
 */

import { useMemo } from "react";
import { priceReview, type Listing } from "../../../lib/listings";
import { TYPICAL_MONTHS, pastMedian, type MarketRecord, type PastMedianHome } from "../../../lib/marketRecords";
import { useAgency } from "../agency/AgencyProvider";
import NotChecked from "../agency/NotChecked";
import { useAgencyProperties } from "../agency/useAgencyProperties";
import { useTypicalDays } from "../agency/useListingMarket";
import { Card } from "../cards";
import { dayText, daysText } from "../listings/listingText";
import { COLORS, TYPE } from "../theme";
import { DataTable, TextAction, formatCurrency, useShowMore, type DataTableColumn } from "../ui";

const MUTED = { ...TYPE.body, color: COLORS.inkMuted } as const;

/** Here only the local median counts, not the number of days the agency set. */
const NO_DAY_LIMIT = Number.POSITIVE_INFINITY;

const COLUMNS: DataTableColumn<PastMedianHome>[] = [
  { key: "address", label: "Home", isRowHeader: true, minWidth: 180, cell: ({ record }) => record.address },
  { key: "area", label: "Area", cell: ({ record }) => record.area },
  { key: "price", label: "Asking price", isNumeric: true, color: COLORS.ink, cell: ({ record }) => formatCurrency(record.price) },
  { key: "days", label: "Days on market", isNumeric: true, color: COLORS.ochre, cell: ({ days }) => days },
  { key: "typical", label: "Local median", isNumeric: true, cell: ({ typical }) => typical.value },
  { key: "sales", label: "Sales behind it", isNumeric: true, cell: ({ typical }) => typical.count },
  { key: "asOf", label: "As of", cell: ({ record }) => dayText(record.importedOn) },
];

function OwnListings({ today, onOpen }: { today: string; onOpen: (listing: Listing) => void }) {
  const { listings } = useAgency();
  const { records, recordOf } = useAgencyProperties();
  const { typicalOf, isLoading, isUnread, retry } = useTypicalDays(listings, records);
  const reviews = listings.filter(({ stage }) => stage === "active").map((listing) => ({ listing, review: priceReview(listing, typicalOf(listing), today, NO_DAY_LIMIT) }));
  const past = reviews.flatMap(({ listing, review }) => (review.status === "review" && review.typical !== null ? [{ listing, days: review.days, typical: review.typical }] : []));
  const { shown, more } = useShowMore(past);
  const missing = reviews.filter(({ review }) => review.status === "missing");
  const compared = reviews.length - missing.length;
  const unknown = missing.filter(({ listing }) => !isUnread(listing));
  const unread = missing.filter(({ listing }) => isUnread(listing)).map(({ listing }) => recordOf(listing.propertyId)?.title ?? "Property not found");
  if (isLoading) return <p role="status" style={MUTED}>Loading the local figures of your listings.</p>;
  if (reviews.length === 0) return <p style={MUTED}>You have no active listings.</p>;
  return (
    <>
    {past.length === 0 && compared > 0 && <p style={MUTED}>{compared === 1 ? "The active listing that could be compared is" : `The ${compared} active listings that could be compared are`} within the local median.</p>}
    {past.length > 0 && <ul>
      {shown.map(({ listing, days, typical }) => (
        <li key={listing.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-2" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
          <div className="min-w-0">
            <p style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>{recordOf(listing.propertyId)?.title ?? "Property not found"}</p>
            <p style={MUTED}><span style={{ color: COLORS.ochre, fontWeight: 600 }}>{daysText(days)} on market.</span> Local typical {daysText(typical.days)} ({typical.basis}).</p>
          </div>
          <TextAction className="min-h-[44px]" onClick={() => onOpen(listing)}>Open the listing<span className="sr-only">: {recordOf(listing.propertyId)?.title}</span></TextAction>
        </li>
      ))}
    </ul>}
    {more}
    {unknown.length > 0 && <p style={MUTED}>Not compared, because the list date or the local median is missing: {unknown.map(({ listing }) => recordOf(listing.propertyId)?.title ?? "Property not found").join("; ")}.</p>}
    <NotChecked titles={unread} onRetry={retry} />
    </>
  );
}

interface PastMedianProps {
  records: readonly MarketRecord[];
  today: string;
  isSample: boolean;
  onOpenListing: (listing: Listing) => void;
}

export default function PastMedian({ records, today, isSample, onOpenListing }: PastMedianProps) {
  const homes = useMemo(() => pastMedian(records, today), [records, today]);
  const { shown, more } = useShowMore(homes);
  const hasActive = records.some(({ kind }) => kind === "asking");
  return (
    <Card title="Active listings past the local median" titleId="past-median-title" tag={isSample ? "Sample data" : undefined} description={`On the market longer than is typical nearby. Homes in your files are compared with sales of the last ${TYPICAL_MONTHS} months.`}>
      <div className="flex flex-col gap-5">
        <section className="flex flex-col gap-2">
          <h4 style={{ ...TYPE.subTitle, color: COLORS.ink }}>Your listings</h4>
          <OwnListings today={today} onOpen={onOpenListing} />
        </section>
        <section className="flex flex-col gap-2">
          <h4 style={{ ...TYPE.subTitle, color: COLORS.ink }}>Homes for sale in your files</h4>
          {homes.length > 0
            ? <DataTable caption="Homes for sale past the local median" mobile="stack" columns={COLUMNS} rows={shown} rowKey={({ record }) => record.id} />
            : <p style={MUTED}>{hasActive ? "None is past its local median, or its area has too few sales to compare with." : "Your files have no homes for sale."}</p>}
          {more}
        </section>
      </div>
    </Card>
  );
}
