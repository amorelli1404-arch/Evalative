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
import { CircleMarker, MapContainer, Popup, TileLayer } from "react-leaflet";
import { COLORS } from "../../lib/design-tokens";
import type { ComparableSale, RentalComparable } from "../../lib/api/client";
import { formatCurrency } from "./ui";

interface ComparableSalesMapProps {
  subjectLatitude: number;
  subjectLongitude: number;
  saleComparables: ComparableSale[];
  rentalComparables: RentalComparable[];
}

export default function ComparableSalesMap({
  subjectLatitude, subjectLongitude, saleComparables, rentalComparables,
}: ComparableSalesMapProps) {
  const saleWithCoords = saleComparables.filter(
    (c): c is ComparableSale & { latitude: number; longitude: number } => c.latitude !== null && c.longitude !== null,
  );
  const rentalWithCoords = rentalComparables.filter(
    (c): c is RentalComparable & { latitude: number; longitude: number } => c.latitude !== null && c.longitude !== null,
  );

  return (
    <MapContainer
      center={[subjectLatitude, subjectLongitude]}
      zoom={13}
      style={{ height: 360, width: "100%", borderRadius: "2px" }}
      scrollWheelZoom={false}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <CircleMarker
        center={[subjectLatitude, subjectLongitude]}
        radius={9}
        pathOptions={{ color: COLORS.ink, fillColor: COLORS.gold, fillOpacity: 1, weight: 2 }}
      >
        <Popup>Your property</Popup>
      </CircleMarker>
      {saleWithCoords.map((c, i) => (
        <CircleMarker
          key={`sale-${i}`}
          center={[c.latitude, c.longitude]}
          radius={6}
          pathOptions={{ color: COLORS.moss, fillColor: COLORS.moss, fillOpacity: 0.7, weight: 1 }}
        >
          <Popup>
            <strong>{c.formatted_address}</strong>
            <br />
            {c.listing_price !== null ? formatCurrency(c.listing_price) : "Price unavailable"} &middot; sale comp
          </Popup>
        </CircleMarker>
      ))}
      {rentalWithCoords.map((c, i) => (
        <CircleMarker
          key={`rental-${i}`}
          center={[c.latitude, c.longitude]}
          radius={6}
          pathOptions={{ color: COLORS.ochre, fillColor: COLORS.ochre, fillOpacity: 0.7, weight: 1 }}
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
