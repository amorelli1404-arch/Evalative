"use client";

/**
 * components/dashboard/listings/ListingList.tsx
 *
 * Every listing in pipeline order, all of them or one stage. An active one
 * shows its days on market, marked once they pass the local typical figure or
 * reach the day the agency set.
 */

import { useMemo } from "react";
import { missingClient } from "../../../lib/agency/workScope";
import type { Client } from "../../../lib/clients";
import { dueState } from "../../../lib/followUps";
import { LISTING_STAGES, LISTING_STAGE_KEYS, daysOnMarket, pipeline, priceReview, sortListings, type Listing, type StageFilter } from "../../../lib/listings";
import { settingsOf } from "../../../lib/opportunitySettings";
import type { PropertyRecord } from "../../../lib/propertyRecords";
import { useAgency } from "../agency/AgencyProvider";
import NotChecked from "../agency/NotChecked";
import { useTypicalDays } from "../agency/useListingMarket";
import { useCanBeElsewhere, useWorkScope } from "../agency/useWorkScope";
import DueText from "../clients/DueText";
import { COLORS, TYPE, alpha } from "../theme";
import { DataTable, formatCurrency, type DataTableColumn } from "../ui";
import { daysText, missingTitle } from "./listingText";

/** Where the focus returns to when the listing is closed again. */
export const listingButtonId = (id: string): string => `listing-${id}`;

/** Sorts after every real day. */
const NO_DAY = "9999";

interface Row {
  listing: Listing;
  title: string;
  locality: string;
  client: string;
  /** Null when the listing is not active or its date is missing. */
  days: number | null;
  needsReview: boolean;
  today: string;
}

function StageFilters({ listings, value, onChange }: { listings: readonly Listing[]; value: StageFilter; onChange: (value: StageFilter) => void }) {
  const options: { key: StageFilter; label: string; count: number }[] = [
    { key: "all", label: "All", count: listings.length },
    ...pipeline(listings).map(({ stage, label, count }) => ({ key: stage, label, count })),
  ];
  return (
    <div role="group" aria-label="Show listings by stage" className="no-print flex flex-wrap gap-2">
      {options.map(({ key, label, count }) => {
        const isOn = key === value;
        return (
          <button
            key={key}
            type="button"
            aria-pressed={isOn}
            onClick={() => onChange(key)}
            className="ws-quick px-3.5 min-h-[44px]"
            style={{ ...TYPE.body, fontWeight: isOn ? 600 : 500, color: isOn ? COLORS.ink : COLORS.inkMuted, border: `1px solid ${isOn ? COLORS.accent : COLORS.lineStrong}`, backgroundColor: isOn ? COLORS.accentSoft : undefined, borderRadius: "var(--ws-radius)" }}
          >
            {label} <span className="tabular-nums">({count})</span>
          </button>
        );
      })}
    </div>
  );
}

function ReviewFlag() {
  return <span className="inline-block whitespace-nowrap px-1.5" style={{ ...TYPE.caption, fontWeight: 600, color: COLORS.ochre, borderRadius: 6, border: `1px solid ${alpha(COLORS.ochre, 0.5)}` }}>Review price</span>;
}

function DaysCell({ row }: { row: Row }) {
  if (row.listing.stage !== "active") return <span>Not active</span>;
  if (row.days === null) return <span>Date missing</span>;
  return (
    <span className="inline-flex flex-wrap items-center justify-end gap-x-3 gap-y-1">
      {row.needsReview && <ReviewFlag />}
      <span style={{ color: COLORS.ink }}>{row.days.toLocaleString("en-US")}</span>
    </span>
  );
}

function TaskCell({ listing, today }: { listing: Listing; today: string }) {
  if (listing.nextTask === "") return <span>None set</span>;
  const due = dueState({ dueOn: listing.nextTaskOn, isDone: false }, today);
  return (
    <span className="block min-w-0 break-words">
      <span style={{ color: COLORS.ink }}>{listing.nextTask}</span>
      {due && <DueText due={due} />}
    </span>
  );
}

const columnsFor = (onOpen: (id: string) => void): DataTableColumn<Row>[] => [
  {
    key: "property", label: "Property", isRowHeader: true, minWidth: 150, sortValue: (row) => row.title,
    cell: ({ listing, title, locality }) => (
      <span className="block min-w-0">
        <button type="button" id={listingButtonId(listing.id)} onClick={() => onOpen(listing.id)} className="ws-link min-h-[44px] max-w-full text-left break-words" style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>{title}</button>
        {locality && <span className="block" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{locality}</span>}
      </span>
    ),
  },
  { key: "client", label: "Client", cell: (row) => <span className="min-w-0 break-words">{row.client}</span>, sortValue: (row) => row.client },
  { key: "agent", label: "Agent", cell: (row) => <span className="min-w-0 break-words">{row.listing.agent || "Not entered"}</span>, sortValue: (row) => row.listing.agent || null },
  { key: "stage", label: "Stage", cell: (row) => LISTING_STAGES[row.listing.stage], sortValue: (row) => LISTING_STAGE_KEYS.indexOf(row.listing.stage) },
  { key: "task", label: "Next task", minWidth: 150, cell: ({ listing, today }) => <TaskCell listing={listing} today={today} />, sortValue: ({ listing }) => listing.nextTaskOn ?? (listing.nextTask === "" ? null : NO_DAY) },
  { key: "price", label: "List price", isNumeric: true, color: COLORS.ink, cell: (row) => (row.listing.listPrice === null ? "Not set" : formatCurrency(row.listing.listPrice)), sortValue: (row) => row.listing.listPrice },
  { key: "days", label: "Days on market", isNumeric: true, sortFirstDirection: "descending", cell: (row) => <DaysCell row={row} />, sortValue: (row) => row.days },
];

interface ListingListProps {
  listings: readonly Listing[];
  clients: readonly Client[];
  records: readonly PropertyRecord[];
  /** The saved properties are still being read. */
  isLoading: boolean;
  /** The account's properties could not be read. */
  isAccountUnavailable: boolean;
  today: string;
  filter: StageFilter;
  onFilter: (filter: StageFilter) => void;
  onOpen: (id: string) => void;
}

function clientName(listing: Listing, names: ReadonlyMap<string, string>, missing: string): string {
  return listing.clientId === null ? "None chosen" : names.get(listing.clientId) ?? missing;
}

export default function ListingList({ listings, clients, records, isLoading, isAccountUnavailable, today, filter, onFilter, onOpen }: ListingListProps) {
  const { listings: everyListing, opportunitySettings } = useAgency();
  // Asked for all of them at once, so choosing whose listings to see loads nothing again.
  const { typicalOf, isUnread, retry } = useTypicalDays(everyListing, records);
  const { staleAfterDays } = settingsOf(opportunitySettings);
  const recordsById = useMemo(() => new Map(records.map((record) => [record.id, record])), [records]);
  const clientNames = useMemo(() => new Map(clients.map(({ id, name }) => [id, name])), [clients]);
  const scope = useWorkScope();
  const canBeElsewhere = useCanBeElsewhere();
  const rows = sortListings(listings)
    .filter((listing) => filter === "all" || listing.stage === filter)
    .map<Row>((listing) => {
      const record = recordsById.get(listing.propertyId);
      return {
        listing,
        title: record?.title ?? missingTitle(listing.propertyId, { isLoading, isAccountUnavailable }, canBeElsewhere),
        locality: record?.locality ?? "",
        client: clientName(listing, clientNames, missingClient(scope)),
        days: listing.stage === "active" ? daysOnMarket(listing, today) : null,
        needsReview: priceReview(listing, typicalOf(listing), today, staleAfterDays).status === "review",
        today,
      };
    });
  return (
    <div className="flex flex-col gap-4">
      <StageFilters listings={listings} value={filter} onChange={onFilter} />
      <div className="ws-panel min-w-0 p-4 md:p-5">
        {rows.length === 0 ? (
          <p role="status" style={{ ...TYPE.body, color: COLORS.inkMuted }}>No listing is at this stage.</p>
        ) : (
          <div className="min-w-0 overflow-x-auto"><DataTable caption="Listings" isLong mobile="stack" columns={columnsFor(onOpen)} rows={rows} rowKey={(row) => row.listing.id} /></div>
        )}
      </div>
      <NotChecked titles={rows.filter((row) => isUnread(row.listing)).map((row) => row.title)} onRetry={retry} />
      {rows.some((row) => row.needsReview) && <p style={{ ...TYPE.caption, color: COLORS.inkMuted }}>&quot;Review price&quot; marks an active listing that has been on the market longer than is typical for its area, or for {daysText(staleAfterDays)} or more.</p>}
    </div>
  );
}
