"use client";

/**
 * components/dashboard/ComparableSalesMap.tsx
 *
 * Task 5's comparable-sales map. Leaflet + OpenStreetMap raster tiles --
 * free, no API key, no signup -- chosen over Google Maps/Mapbox per the
 * project's standing cost-minimization decision. Only given real
 * coordinates (schema/013_comparable_geo.sql, schema/014_property_rental_
 * comparables.sql); a comp RentCast didn't return coordinates for is
 * simply omitted from the map rather than placed with a guessed location.
 *
 * Sale and rental listings differ in shape as well as color (./mapMarks),
 * and the chosen one is larger, outlined and labeled with what it asks.
 *
 * Kept in its own file so it can be dynamically imported with ssr:false --
 * Leaflet reads `window` at module load time and cannot run during
 * server-side rendering.
 */

import type { LatLngBoundsExpression } from "leaflet";
import { useEffect } from "react";
import { MapContainer, Marker, Popup, Tooltip, useMap } from "react-leaflet";
import type { ComparableSale, RentalComparable } from "../../lib/api/client";
import { prefersReducedMotion } from "../../lib/motion";
import styles from "./ComparableSalesMap.module.css";
import { MeasureWhenShown, NameMap, POPUP_EDGE, POPUP_WIDTH, PRESS_PX, StepToPopup, StreetTiles, markIcon, type MarkState, type Position } from "./mapParts";
import { formatCurrency } from "./ui";

interface ComparableSalesMapProps {
  subjectLatitude: number;
  subjectLongitude: number;
  saleComparables: ComparableSale[];
  rentalComparables: RentalComparable[];
  /** Height in pixels or a CSS length ("100%" fills a framed panel); defaults to the standalone map's 360. */
  height?: number | string;
  /** For a map too small for a full-width popup. */
  isCompact?: boolean;
  /** A listing id as lib/mapListings.ts builds them ("sale-0", "rental-2"): drawn larger, labeled and brought into view. */
  selectedId?: string | null;
  /** When given, the caller shows the chosen listing itself, so listings open no popup on the map. */
  onSelect?: (id: string) => void;
  /** What the marker in the middle is. Say so when it is a demo location. */
  subjectLabel?: string;
  /** Opens zoomed to every listing instead of at one fixed distance around the property. */
  isFitted?: boolean;
}

interface PlacedListing {
  id: string;
  kind: "sale" | "rental";
  address: string;
  /** "$385,000 asking"; says so when the listing gave no price. */
  amount: string;
  position: Position;
}

const DEFAULT_ZOOM = 13;
/** Close enough to tell two listings on one street apart, far enough to keep the area in view. */
const FITTED_MAX_ZOOM = 15;
const FITTED_PADDING: Position = [44, 44];
const SELECTED_Z_OFFSET = 1000;

/** The listings that came with coordinates. Ids come from each one's place in the list it arrived in, so they match lib/mapListings.ts. */
function placeListings(sales: readonly ComparableSale[], rentals: readonly RentalComparable[]): PlacedListing[] {
  const place = (listing: ComparableSale | RentalComparable, kind: PlacedListing["kind"], index: number, amount: string): PlacedListing[] =>
    listing.latitude === null || listing.longitude === null
      ? []
      : [{ id: `${kind}-${index}`, kind, address: listing.formatted_address, amount, position: [listing.latitude, listing.longitude] }];
  return [
    ...sales.flatMap((sale, index) => place(sale, "sale", index, sale.listing_price !== null ? `${formatCurrency(sale.listing_price)} asking` : "Price not reported")),
    ...rentals.flatMap((rental, index) => place(rental, "rental", index, rental.listing_rent !== null ? `${formatCurrency(rental.listing_rent)}/mo asking` : "Rent not reported")),
  ];
}

/** Brings the selected listing into view without changing the zoom the user chose. */
export function PanToSelected({ position }: { position: Position | null }) {
  const map = useMap();
  const latitude = position?.[0];
  const longitude = position?.[1];
  useEffect(() => {
    if (latitude === undefined || longitude === undefined) return;
    if (!map.getBounds().pad(-0.15).contains([latitude, longitude])) map.panTo([latitude, longitude], { animate: !prefersReducedMotion() });
  }, [map, latitude, longitude]);
  return null;
}

interface ListingMarkerProps {
  listing: PlacedListing;
  state: MarkState;
  size: keyof typeof POPUP_WIDTH;
  canAnimate: boolean;
  onSelect?: (id: string) => void;
}

/** Not a Tab stop: every caller lists the same listings beside or below the map, in an order a keyboard can follow. */
function ListingMarker({ listing, state, size, canAnimate, onSelect }: ListingMarkerProps) {
  const isSelected = state === "selected";
  return (
    <Marker
      position={listing.position}
      icon={markIcon(listing.kind, state)}
      keyboard={false}
      riseOnHover
      zIndexOffset={isSelected ? SELECTED_Z_OFFSET : 0}
      eventHandlers={onSelect ? { click: () => onSelect(listing.id) } : undefined}
    >
      {onSelect ? (
        // Keyed: Leaflet reads whether a label stays only when it is made.
        <Tooltip key={isSelected ? "stays" : "hover"} permanent={isSelected} direction="top" offset={[0, -PRESS_PX / 2]} opacity={1} className={styles.label}>
          {listing.amount}
          {!isSelected && <span className={styles.address}>{listing.address}</span>}
        </Tooltip>
      ) : (
        <Popup autoPan={canAnimate} autoPanPaddingTopLeft={POPUP_EDGE[size]} maxWidth={POPUP_WIDTH[size]}>
          <strong>{listing.address}</strong>
          <br />
          {listing.amount} &middot; {listing.kind === "sale" ? "sale listing" : "rental listing"}
        </Popup>
      )}
    </Marker>
  );
}

export default function ComparableSalesMap({
  subjectLatitude, subjectLongitude, saleComparables, rentalComparables, height = 360, selectedId = null, onSelect, subjectLabel = "This property", isCompact = false, isFitted = false,
}: ComparableSalesMapProps) {
  const listings = placeListings(saleComparables, rentalComparables);
  const selected = listings.find((listing) => listing.id === selectedId);
  const canAnimate = !prefersReducedMotion();
  const size = isCompact ? "compact" : "full";
  const home: Position = [subjectLatitude, subjectLongitude];
  const bounds: LatLngBoundsExpression = [home, ...listings.map((listing) => listing.position)];
  const opening = isFitted && listings.length > 0
    ? { bounds, boundsOptions: { padding: FITTED_PADDING, maxZoom: FITTED_MAX_ZOOM } }
    : { center: home, zoom: DEFAULT_ZOOM };
  const stateOf = (id: string): MarkState => (selected === undefined ? "plain" : id === selected.id ? "selected" : "quiet");

  return (
    <MapContainer
      // Leaflet reads where to open only once, so another home gets a map of its own.
      key={home.join()}
      {...opening}
      className={isCompact ? `${styles.map} ${styles.compact}` : styles.map}
      style={{ height }}
      scrollWheelZoom={false}
      zoomAnimation={canAnimate}
      fadeAnimation={canAnimate}
      markerZoomAnimation={canAnimate}
    >
      <StreetTiles />
      <NameMap label={`Map centered on ${subjectLabel}, with ${listings.length} listing${listings.length === 1 ? "" : "s"}`} />
      <PanToSelected position={selected?.position ?? null} />
      <StepToPopup size={size} />
      <MeasureWhenShown />
      <Marker position={home} icon={markIcon("home", "plain")} keyboard={false} riseOnHover>
        <Popup autoPan={canAnimate} autoPanPaddingTopLeft={POPUP_EDGE[size]} maxWidth={POPUP_WIDTH[size]}>{subjectLabel}</Popup>
      </Marker>
      {listings.map((listing) => (
        <ListingMarker key={listing.id} listing={listing} state={stateOf(listing.id)} size={size} canAnimate={canAnimate} onSelect={onSelect} />
      ))}
    </MapContainer>
  );
}
