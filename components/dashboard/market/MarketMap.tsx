"use client";

/**
 * components/dashboard/market/MarketMap.tsx
 *
 * The market map itself: homes as marks and areas as circles with their
 * figure written on them (lib/marketMap.ts). It shares its tiles, marks and
 * controls with the listings map (ComparableSalesMap.tsx). Like that one it
 * is loaded with ssr:false, and everything on it is also in the list beside it.
 */

import "leaflet/dist/leaflet.css";
import { divIcon, latLngBounds, type DivIcon } from "leaflet";
import { useEffect, useMemo } from "react";
import { Circle, MapContainer, Marker, TileLayer, Tooltip, useMap } from "react-leaflet";
import type { HomeLayer, MapHome, Place } from "../../../lib/marketMap";
import { prefersReducedMotion } from "../../../lib/motion";
import { MeasureWhenShown, NameMap, PanToSelected, markIcon } from "../ComparableSalesMap";
import mapStyles from "../ComparableSalesMap.module.css";
import { COLORS } from "../theme";
import { formatCurrency } from "../ui";
import { areaId, markOf, type ShownArea } from "./layerMarks";
import styles from "./MarketMap.module.css";

const AREA_RADIUS_METERS = 1600;
const METERS_PER_DEGREE_NORTH = 111_320;
const FIT = { padding: [48, 48] as [number, number], maxZoom: 14 };

/** Built from a figure and nothing a file could write: Leaflet takes markup. */
function plateIcon(text: string, isSelected: boolean): DivIcon {
  const plate = document.createElement("span");
  plate.className = styles.plate;
  plate.dataset.selected = String(isSelected);
  plate.textContent = text;
  return divIcon({ className: styles.area, html: plate, iconSize: [110, 34] });
}

/** Shows everything again when other homes or areas are asked for, and leaves the map alone when one is only selected. */
function FitTo({ places, fitKey }: { places: readonly Place[]; fitKey: string }) {
  const map = useMap();
  useEffect(() => {
    if (places.length > 0) map.fitBounds(latLngBounds(places.map(([north, east]) => [north, east])), { ...FIT, animate: false });
    // The places come with the key: a new list of the same ones must not move the map.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, fitKey]);
  return null;
}

function AreaMark({ area, isSelected, onSelect }: { area: ShownArea; isSelected: boolean; onSelect: () => void }) {
  const center: [number, number] = [area.place[0], area.place[1]];
  // On the top edge of the circle, so the figure does not lie over the homes in it.
  const top: [number, number] = [center[0] + AREA_RADIUS_METERS / METERS_PER_DEGREE_NORTH, center[1]];
  const icon = useMemo(() => plateIcon(area.value === null ? "No figure" : area.text, isSelected), [area.value, area.text, isSelected]);
  const isKnown = area.strength !== null;
  return (
    <>
      <Circle
        center={center} radius={AREA_RADIUS_METERS} eventHandlers={{ click: onSelect }}
        pathOptions={{ color: isSelected ? COLORS.canvas : COLORS.gold, weight: isSelected ? 4 : 2, dashArray: isKnown ? undefined : "4 6", fillColor: COLORS.gold, fillOpacity: isKnown ? 0.12 * (area.strength ?? 0) : 0 }}
      />
      <Marker position={top} icon={icon} keyboard={false} riseOnHover zIndexOffset={isSelected ? 1000 : 0} eventHandlers={{ click: onSelect }}>
        <Tooltip direction="top" offset={[0, -18]} opacity={1} className={mapStyles.label}>{area.area}<span className={mapStyles.address}>{area.text}</span></Tooltip>
      </Marker>
    </>
  );
}

interface MarketMapProps {
  homes: readonly (MapHome & { place: Place })[];
  layers: readonly HomeLayer[];
  areas: readonly ShownArea[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** Changes when other homes or areas are asked for. */
  fitKey: string;
}

export default function MarketMap({ homes, layers, areas, selectedId, onSelect, fitKey }: MarketMapProps) {
  const canAnimate = !prefersReducedMotion();
  const places = [...homes.map(({ place }) => place), ...areas.map(({ place }) => place)];
  const chosen = homes.find(({ id }) => id === selectedId)?.place ?? areas.find(({ area }) => areaId(area) === selectedId)?.place ?? null;
  return (
    <MapContainer bounds={latLngBounds(places.map(([north, east]) => [north, east]))} boundsOptions={FIT} className={mapStyles.map} style={{ height: "100%" }} scrollWheelZoom={false} zoomAnimation={canAnimate} fadeAnimation={canAnimate} markerZoomAnimation={canAnimate}>
      <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      <NameMap label={`Market map with ${homes.length} homes and ${areas.length} areas. The list beside it has the same.`} />
      <FitTo places={places} fitKey={fitKey} />
      <PanToSelected position={chosen === null ? null : [chosen[0], chosen[1]]} />
      <MeasureWhenShown />
      {areas.map((area) => <AreaMark key={area.area} area={area} isSelected={areaId(area.area) === selectedId} onSelect={() => onSelect(areaId(area.area))} />)}
      {homes.map((home) => {
        const isSelected = home.id === selectedId;
        return (
          <Marker key={home.id} position={[home.place[0], home.place[1]]} icon={markIcon(markOf(home, layers), isSelected ? "selected" : "plain")} keyboard={false} riseOnHover zIndexOffset={isSelected ? 1000 : 500} eventHandlers={{ click: () => onSelect(home.id) }}>
            <Tooltip key={isSelected ? "stays" : "hover"} permanent={isSelected} direction="top" offset={[0, -15]} opacity={1} className={mapStyles.label}>
              {home.price === null ? "Price not reported" : `${formatCurrency(home.price)} ${home.kind === "sold" ? "sold" : "asking"}`}
              {!isSelected && <span className={mapStyles.address}>{home.address}</span>}
            </Tooltip>
          </Marker>
        );
      })}
    </MapContainer>
  );
}
