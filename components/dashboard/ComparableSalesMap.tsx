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
 * Kept in its own file so it can be dynamically imported with ssr:false --
 * Leaflet reads `window` at module load time and cannot run during
 * server-side rendering.
 */

import "leaflet/dist/leaflet.css";
import { useEffect } from "react";
import { CircleMarker, MapContainer, Popup, TileLayer, useMap } from "react-leaflet";
import { COLORS } from "./theme";
import type { ComparableSale, RentalComparable } from "../../lib/api/client";
import { formatCurrency } from "./ui";

interface ComparableSalesMapProps {
  subjectLatitude: number;
  subjectLongitude: number;
  saleComparables: ComparableSale[];
  rentalComparables: RentalComparable[];
  /** Height in pixels or a CSS length ("100%" fills a framed panel); defaults to the standalone map's 360. */
  height?: number | string;
  /** A listing id as lib/mapListings.ts builds them ("sale-0", "rental-2"): drawn larger and brought into view. */
  selectedId?: string | null;
  onSelect?: (id: string) => void;
}

const SELECTED_RADIUS = 10;
const DEFAULT_RADIUS = 6;

/** Brings the selected listing into view without changing the zoom the user chose. */
function PanToSelected({ position }: { position: [number, number] | null }) {
  const map = useMap();
  const latitude = position?.[0];
  const longitude = position?.[1];
  useEffect(() => {
    if (latitude === undefined || longitude === undefined) return;
    if (!map.getBounds().pad(-0.15).contains([latitude, longitude])) map.panTo([latitude, longitude]);
  }, [map, latitude, longitude]);
  return null;
}

export default function ComparableSalesMap({
  subjectLatitude, subjectLongitude, saleComparables, rentalComparables, height = 360, selectedId = null, onSelect,
}: ComparableSalesMapProps) {
  // Ids come from each listing's place in the list it arrived in, so they match lib/mapListings.ts.
  const saleWithCoords = saleComparables
    .map((c, i) => ({ ...c, id: `sale-${i}` }))
    .filter((c): c is ComparableSale & { id: string; latitude: number; longitude: number } => c.latitude !== null && c.longitude !== null);
  const rentalWithCoords = rentalComparables
    .map((c, i) => ({ ...c, id: `rental-${i}` }))
    .filter((c): c is RentalComparable & { id: string; latitude: number; longitude: number } => c.latitude !== null && c.longitude !== null);
  const selected = [...saleWithCoords, ...rentalWithCoords].find((c) => c.id === selectedId);
  const markerStyle = (id: string, color: string) =>
    id === selectedId
      ? { color: COLORS.ink, fillColor: color, fillOpacity: 1, weight: 2.5 }
      : { color, fillColor: color, fillOpacity: selectedId === null ? 0.7 : 0.45, weight: 1 };

  return (
    <MapContainer
      center={[subjectLatitude, subjectLongitude]}
      zoom={13}
      style={{ height, width: "100%", borderRadius: "2px" }}
      scrollWheelZoom={false}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <PanToSelected position={selected ? [selected.latitude, selected.longitude] : null} />
      <CircleMarker
        center={[subjectLatitude, subjectLongitude]}
        radius={9}
        pathOptions={{ color: COLORS.ink, fillColor: COLORS.accent, fillOpacity: 1, weight: 2 }}
      >
        <Popup>Your property</Popup>
      </CircleMarker>
      {saleWithCoords.map((c) => (
        <CircleMarker
          key={c.id}
          center={[c.latitude, c.longitude]}
          radius={c.id === selectedId ? SELECTED_RADIUS : DEFAULT_RADIUS}
          pathOptions={markerStyle(c.id, COLORS.moss)}
          eventHandlers={onSelect ? { click: () => onSelect(c.id) } : undefined}
        >
          <Popup>
            <strong>{c.formatted_address}</strong>
            <br />
            {c.listing_price !== null ? formatCurrency(c.listing_price) : "Price unavailable"} &middot; listed price
          </Popup>
        </CircleMarker>
      ))}
      {rentalWithCoords.map((c) => (
        <CircleMarker
          key={c.id}
          center={[c.latitude, c.longitude]}
          radius={c.id === selectedId ? SELECTED_RADIUS : DEFAULT_RADIUS}
          pathOptions={markerStyle(c.id, COLORS.ochre)}
          eventHandlers={onSelect ? { click: () => onSelect(c.id) } : undefined}
        >
          <Popup>
            <strong>{c.formatted_address}</strong>
            <br />
            {c.listing_rent !== null ? `${formatCurrency(c.listing_rent)}/mo` : "Rent unavailable"} &middot; rental comp
          </Popup>
        </CircleMarker>
      ))}
    </MapContainer>
  );
}
