"use client";

/**
 * components/dashboard/MarketMapExplorer.tsx
 *
 * The market map with its listings beside it, at one height. Choosing a row
 * or a marker picks out the same listing in both: the marker grows, takes an
 * outline and says what it asks, and the row is marked and opens to the rest
 * of its facts. On a narrow screen the list is under the map, so a line
 * between them says which listing a marker is and leads to its row. The list is every comparable sale and rental listing the
 * sync returned, nearest first (lib/mapListings.ts); one without coordinates
 * is listed but says it is not on the map.
 */

import dynamic from "next/dynamic";
import { useEffect, useRef, useState, type RefObject } from "react";
import type { ComparableSale, RentalComparable } from "../../lib/api/client";
import { buildMapListings, filterMapListings, listingsKey, type ListingFilter, type MapListing } from "../../lib/mapListings";
import { prefersReducedMotion, scrollBehaviorFor } from "../../lib/motion";
import { SecondaryButton } from "./cards";
import ListingDetail from "./ListingDetail";
import ListingRow, { KIND_COPY } from "./ListingRow";
import styles from "./MarketMapExplorer.module.css";
import SlidingTabs from "./SlidingTabs";
import { ListingMark, MapKey } from "./marketParts";
import { EmptyState, UnavailableState } from "./states";
import { COLORS, TYPE } from "./theme";
import { useRelevanceContext } from "./usePropertyData";
import { formatCurrency } from "./ui";
import { Icon } from "./workspace/icons";

/** The marker in the middle of a demo map is a city center, not a real property. */
export const DEMO_SUBJECT_LABEL = "Demo location";
export const DEMO_MAP_NOTE = "Demo location. The pins are placed around a city center to show how the map works; none is a real listing or address.";

// Leaflet reads `window` at module load -- must never run during SSR.
// Exported so the valuation view's comparables use the same lazily loaded map.
export const LazyComparableSalesMap = dynamic(() => import("./ComparableSalesMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center" style={{ backgroundColor: COLORS.inset }}>
      <span role="status" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>Loading map…</span>
    </div>
  ),
});

/** `isolate` keeps Leaflet's own stacking under the top bar and the menus. */
export const MAP_FRAME = {
  className: "isolate overflow-hidden",
  style: { border: `1px solid ${COLORS.hairline}`, borderRadius: "var(--ws-radius)" },
} as const;

/** What a phone lists before it is asked for the rest. */
const ROWS_ON_PHONES = 4;

const detailIdOf = (listing: MapListing) => `listing-detail-${listing.id}`;

interface ListingItemProps {
  listing: MapListing;
  listings: readonly MapListing[];
  isSelected: boolean;
  /** Past the first rows, which are all a phone shows until asked for the rest. */
  isLater: boolean;
  onToggle: () => void;
  onShowMap: () => void;
}

function ListingItem({ listing, listings, isSelected, isLater, onToggle, onShowMap }: ListingItemProps) {
  const detailId = detailIdOf(listing);
  return (
    <li data-listing-id={listing.id} data-selected={isSelected} className={isLater ? `${styles.row} ${styles.later}` : styles.row}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isSelected}
        aria-controls={isSelected ? detailId : undefined}
        className={`w-full flex items-center gap-2 py-3 pl-4 pr-3 ${isSelected ? "" : "ws-row"}`}
        style={{ outlineOffset: -3 }}
      >
        <ListingRow listing={listing} isSelected={isSelected} />
        <span aria-hidden="true" className="ws-turn no-print shrink-0" data-open={isSelected} style={{ color: COLORS.inkMuted }}><Icon name="down" size={17} /></span>
      </button>
      {listing.position === null && <p className="px-4 pb-3 sm:pl-[46px]" style={{ ...TYPE.source, color: COLORS.ochre }}>Not on the map: no coordinates returned</p>}
      {isSelected && <ListingDetail id={detailId} listing={listing} listings={listings} onClose={onToggle} onShowMap={listing.position === null ? undefined : onShowMap} />}
    </li>
  );
}

const amountText = (listing: MapListing): string =>
  listing.amount === null ? KIND_COPY[listing.kind].missingAmount : `${formatCurrency(listing.amount)}${KIND_COPY[listing.kind].unit} asking`;

const rowOf = (list: HTMLElement | null, id: string) => list?.querySelector<HTMLElement>(`[data-listing-id="${id}"]`) ?? null;
const scrollBehavior = () => scrollBehaviorFor(prefersReducedMotion());

/** Brings the chosen row to the top of the list beside the map. Where the list does not scroll, the page is left where it is. */
function useRowInView(listRef: RefObject<HTMLUListElement | null>, selectedId: string | null) {
  useEffect(() => {
    const list = listRef.current;
    const row = selectedId === null ? null : rowOf(list, selectedId);
    if (list && row) list.scrollTo({ top: row.offsetTop, behavior: scrollBehavior() });
  }, [listRef, selectedId]);
}

/** Under the map on a narrow screen: the listing a marker stands for, and the way to its row. */
function ChosenListing({ listing, onShowRow }: { listing: MapListing; onShowRow: () => void }) {
  return (
    <div className="no-print flex items-center justify-between gap-4 px-4 py-3 lg:hidden" style={{ backgroundColor: COLORS.accentSoft, border: `1px solid ${COLORS.accent}`, borderRadius: "var(--ws-radius)" }}>
      <p className="flex min-w-0 items-start gap-2.5" style={{ ...TYPE.caption, color: COLORS.ink }}>
        <span className="mt-0.5"><ListingMark kind={listing.kind} size={18} isOutlined /></span>
        <span className="min-w-0"><strong style={{ fontWeight: 600 }}>{amountText(listing)}</strong><span className="block break-words" style={{ color: COLORS.inkMuted }}>{listing.address}</span></span>
      </p>
      <SecondaryButton onClick={onShowRow} className="shrink-0">See details</SecondaryButton>
    </div>
  );
}

interface MarketMapExplorerProps {
  /** Null until the sync returns coordinates; the listings are still listed. */
  subjectLatitude: number | null;
  subjectLongitude: number | null;
  saleComparables: ComparableSale[];
  rentalComparables: RentalComparable[];
  isDemo: boolean;
}

export default function MarketMapExplorer({ subjectLatitude, subjectLongitude, saleComparables, rentalComparables, isDemo }: MarketMapExplorerProps) {
  // Ids are positions in the returned list, so the choice only counts for the listings it was made from.
  const [selection, setSelection] = useState<{ id: string; key: string } | null>(null);
  const [filter, setFilter] = useState<ListingFilter>("all");
  const [isExpanded, setIsExpanded] = useState(false);
  const mapRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const listings = buildMapListings(saleComparables, rentalComparables, useRelevanceContext());
  const key = listingsKey(listings);
  const shown = filterMapListings(listings, filter);
  const selected = selection?.key === key ? shown.find((listing) => listing.id === selection.id) ?? null : null;
  const selectedId = selected?.id ?? null;
  useRowInView(listRef, selectedId);

  const select = (id: string) => {
    setSelection({ id, key });
    if (shown.findIndex((listing) => listing.id === id) >= ROWS_ON_PHONES) setIsExpanded(true);
  };
  const toggleRow = (id: string) => {
    if (id !== selectedId) return select(id);
    // The button inside the closing details would take the focus with it.
    rowOf(listRef.current, id)?.querySelector("button")?.focus({ preventScroll: true });
    setSelection(null);
  };
  const showRow = (id: string) => {
    const row = rowOf(listRef.current, id);
    row?.querySelector("button")?.focus({ preventScroll: true });
    row?.scrollIntoView({ block: "start", behavior: scrollBehavior() });
  };
  const showMap = () => mapRef.current?.scrollIntoView({ block: "start", behavior: scrollBehavior() });

  const homeLabel = isDemo ? DEMO_SUBJECT_LABEL : "This property";
  const filters = [
    { key: "all", label: `All ${listings.length}` },
    { key: "sale", label: `Sale ${saleComparables.length}` },
    { key: "rental", label: `Rental ${rentalComparables.length}` },
  ] as const;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <SlidingTabs label="Show listings" options={filters} active={filter} onChange={setFilter} className="w-full sm:w-auto" />
        <MapKey items={[{ kind: "home", label: homeLabel }, { kind: "sale", label: "Sale listing" }, { kind: "rental", label: "Rental listing" }]} />
      </div>
      <div className="grid gap-3 lg:gap-4 lg:grid-cols-2 xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        {subjectLatitude !== null && subjectLongitude !== null ? (
          <div ref={mapRef} className={`ws-anchor h-[300px] sm:h-[380px] lg:h-[500px] ${MAP_FRAME.className}`} style={MAP_FRAME.style}>
            <LazyComparableSalesMap
              subjectLatitude={subjectLatitude}
              subjectLongitude={subjectLongitude}
              saleComparables={filter === "rental" ? [] : saleComparables}
              rentalComparables={filter === "sale" ? [] : rentalComparables}
              height="100%"
              isFitted
              selectedId={selectedId}
              onSelect={select}
              subjectLabel={isDemo ? DEMO_SUBJECT_LABEL : undefined}
            />
          </div>
        ) : (
          <UnavailableState what="Map of these listings">Coordinates aren&apos;t available for this property yet. The next update adds them.</UnavailableState>
        )}
        {selected && <ChosenListing listing={selected} onShowRow={() => showRow(selected.id)} />}
        <div className="flex min-w-0 flex-col overflow-hidden lg:h-[500px] print:!h-auto" style={{ border: MAP_FRAME.style.border, borderRadius: MAP_FRAME.style.borderRadius, backgroundColor: COLORS.inset }}>
          <p className="shrink-0 px-4 py-2.5" style={{ ...TYPE.source, color: COLORS.inkMuted, borderBottom: `1px solid ${COLORS.hairline}` }}>
            <span role="status">{shown.length} listing{shown.length === 1 ? "" : "s"}, nearest first</span>
            <span className="sr-only" role="status">{selected ? `Selected ${selected.address}, ${amountText(selected)}.` : ""}</span>
          </p>
          {shown.length === 0 ? (
            <div className="p-4"><EmptyState title="No listings of this kind">None were returned for this address.</EmptyState></div>
          ) : (
            <ul ref={listRef} className="ws-scroll relative min-h-0 flex-1 overflow-y-auto print:!overflow-visible" aria-label="Listings near this address">
              {shown.map((listing, index) => (
                <ListingItem key={listing.id} listing={listing} listings={listings} isSelected={listing.id === selectedId} isLater={!isExpanded && index >= ROWS_ON_PHONES} onToggle={() => toggleRow(listing.id)} onShowMap={showMap} />
              ))}
            </ul>
          )}
          {!isExpanded && shown.length > ROWS_ON_PHONES && (
            <div className="no-print p-3 lg:hidden" style={{ borderTop: MAP_FRAME.style.border }}>
              <SecondaryButton onClick={() => setIsExpanded(true)} className="w-full">Show all {shown.length} listings</SecondaryButton>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
