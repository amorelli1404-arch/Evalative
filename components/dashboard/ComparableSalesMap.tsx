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

import "leaflet/dist/leaflet.css";
import { divIcon, type DivIcon, type LatLngBoundsExpression } from "leaflet";
import { useEffect } from "react";
import { MapContainer, Marker, Popup, TileLayer, Tooltip, useMap, useMapEvents } from "react-leaflet";
import type { ComparableSale, RentalComparable } from "../../lib/api/client";
import { prefersReducedMotion } from "../../lib/motion";
import styles from "./ComparableSalesMap.module.css";
import { markMarkup, type MarkKind } from "./mapMarks";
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

type Position = [number, number];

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
const MARK_PX = { home: 30, listing: 20, selected: 30 } as const;
/** The box around a mark, so a small mark is still easy to press. */
const PRESS_PX = 30;
const SELECTED_Z_OFFSET = 1000;

type MarkState = "plain" | "quiet" | "selected";

const iconCache = new Map<string, DivIcon>();

/** One icon per look. Leaflet redraws a marker whenever it is handed a new icon object, so they are kept. */
export function markIcon(kind: MarkKind, state: MarkState): DivIcon {
  const key = `${kind}-${state}`;
  const kept = iconCache.get(key);
  if (kept) return kept;
  const sizePx = kind === "home" ? MARK_PX.home : state === "selected" ? MARK_PX.selected : MARK_PX.listing;
  const icon = divIcon({
    className: state === "quiet" ? `${styles.mark} ${styles.markQuiet}` : styles.mark,
    html: markMarkup(kind, { sizePx, isSelected: state === "selected" || kind === "home" }),
    iconSize: [PRESS_PX, PRESS_PX],
    popupAnchor: [0, -PRESS_PX / 3],
  });
  iconCache.set(key, icon);
  return icon;
}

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

/** Leaflet measures itself only when the window resizes. A map shown again after being hidden needs measuring too. */
export function MeasureWhenShown() {
  const map = useMap();
  useEffect(() => {
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => {
      // While hidden it has no size, and measuring then would move the center.
      if (entry.contentRect.width > 0 && entry.contentRect.height > 0) map.invalidateSize({ animate: false });
    });
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map]);
  return null;
}

/** The map takes focus so the arrow keys can move it; this says what it is when it does. */
export function NameMap({ label }: { label: string }) {
  const map = useMap();
  useEffect(() => {
    const container = map.getContainer();
    container.setAttribute("role", "region");
    container.setAttribute("aria-label", label);
  }, [map, label]);
  return null;
}

/** Widest a popup's content may be, in pixels. */
const POPUP_WIDTH = { full: 300, compact: 150 } as const;
/** Room kept around an open popup's marker, in pixels: half the popup's width at the sides, its height above. */
const POPUP_ROOM = {
  full: { paddingTopLeft: [160, 140], paddingBottomRight: [160, 20] },
  compact: { paddingTopLeft: [100, 130], paddingBottomRight: [100, 10] },
} satisfies Record<string, Record<string, [number, number]>>;

/** Keeps an opened popup clear of the zoom buttons and of what a page lays over the top edge. A compact map has no such room. */
const POPUP_EDGE = { full: [56, 48], compact: [5, 5] } satisfies Record<string, [number, number]>;

/** Leaflet always glides to fit a popup. With reduced motion that is switched off, so the map is moved in one step instead. */
function StepToPopup({ size }: { size: keyof typeof POPUP_ROOM }) {
  const map = useMapEvents({
    popupopen: ({ popup }) => {
      const position = popup.getLatLng();
      if (position && prefersReducedMotion()) map.panInside(position, { ...POPUP_ROOM[size], animate: false });
    },
  });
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
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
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
