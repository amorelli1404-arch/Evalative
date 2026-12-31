"use client";

/**
 * components/dashboard/listings/ListingsMapCanvas.tsx
 *
 * The map itself: a mark for every listing with a place, and, while the agent
 * places one, a click or the middle of the map as the spot. In its own file
 * because Leaflet cannot run on the server and is only downloaded when the
 * map is opened (ListingsMap.tsx).
 */

import type { LatLngBoundsExpression, Marker as LeafletMarker } from "leaflet";
import { useEffect, useRef } from "react";
import { MapContainer, Marker, Popup, useMap, useMapEvents } from "react-leaflet";
import type { MapPlace } from "../../../lib/listings";
import { prefersReducedMotion } from "../../../lib/motion";
import mapStyles from "../ComparableSalesMap.module.css";
import { MeasureWhenShown, NameMap, POPUP_EDGE, POPUP_WIDTH, StepToPopup, StreetTiles, markIcon, type Position } from "../mapParts";
import { COLORS, TYPE } from "../theme";
import { TextAction } from "../ui";

export interface MapPin {
  id: string;
  title: string;
  lines: readonly string[];
  point: MapPlace;
  /** The agent put it there, and can put it somewhere else. */
  isByAgent: boolean;
}

/** The home being placed, and where the agent pointed so far. */
export interface Pointing {
  title: string;
  point: MapPlace | null;
}

interface ListingsMapCanvasProps {
  pins: readonly MapPin[];
  pointing: Pointing | null;
  onPoint: (point: MapPlace) => void;
  /** Where the middle of the map is, whenever it comes to rest: the keyboard's way to point. Keep it the same function. */
  onCenter: (center: MapPlace) => void;
  onOpen: (id: string) => void;
  onMove: (id: string) => void;
  height: number;
}

/** The mainland United States, for a map with nothing on it yet. */
const COUNTRY: LatLngBoundsExpression = [[24.5, -125], [49.5, -66.9]];
const PINS_MAX_ZOOM = 14;
const PINS_PADDING: Position = [44, 44];

const positionOf = ({ latitude, longitude }: MapPlace): Position => [latitude, longitude];

const placeOf = ({ lat, lng }: { lat: number; lng: number }): MapPlace => ({ latitude: lat, longitude: lng });

function PointByHand({ isPointing, onPoint, onCenter }: { isPointing: boolean } & Pick<ListingsMapCanvasProps, "onPoint" | "onCenter">) {
  const map = useMapEvents({
    click: ({ latlng }) => { if (isPointing) onPoint(placeOf(latlng.wrap())); },
    moveend: () => onCenter(placeOf(map.getCenter().wrap())),
  });
  useEffect(() => {
    // The way from the whole country to one roof is long, so the wheel helps while placing. Otherwise it scrolls the page.
    if (isPointing) map.scrollWheelZoom.enable();
    else map.scrollWheelZoom.disable();
    map.getContainer().style.cursor = isPointing ? "crosshair" : "";
  }, [map, isPointing]);
  // The map can be right as it opened, without having been moved.
  useEffect(() => onCenter(placeOf(map.getCenter().wrap())), [map, onCenter]);
  return null;
}

/** A spot set from the keyboard can be under the edge; the map follows it. */
function KeepInView({ point }: { point: MapPlace | null }) {
  const map = useMap();
  const latitude = point?.latitude;
  const longitude = point?.longitude;
  useEffect(() => {
    if (latitude === undefined || longitude === undefined) return;
    if (!map.getBounds().contains([latitude, longitude])) map.panTo([latitude, longitude], { animate: !prefersReducedMotion() });
  }, [map, latitude, longitude]);
  return null;
}

function Pin({ pin, isQuiet, onOpen, onMove }: { pin: MapPin; isQuiet: boolean } & Pick<ListingsMapCanvasProps, "onOpen" | "onMove">) {
  const markerRef = useRef<LeafletMarker>(null);
  const move = () => {
    markerRef.current?.closePopup();
    onMove(pin.id);
  };
  return (
    <Marker ref={markerRef} position={positionOf(pin.point)} icon={markIcon("home", isQuiet ? "quiet" : "plain")} title={pin.title} riseOnHover>
      <Popup autoPan={!prefersReducedMotion()} autoPanPaddingTopLeft={POPUP_EDGE.full} maxWidth={POPUP_WIDTH.full}>
        <span className="flex flex-col gap-1" style={{ ...TYPE.body, color: COLORS.ink }}>
          <strong className="break-words">{pin.title}</strong>
          {pin.lines.map((line) => <span key={line} style={{ color: COLORS.inkMuted }}>{line}</span>)}
          <span className="flex flex-wrap gap-x-4">
            <TextAction className="min-h-[44px]" onClick={() => onOpen(pin.id)}>Open the listing</TextAction>
            {pin.isByAgent && <TextAction className="min-h-[44px]" onClick={move}>Move it</TextAction>}
          </span>
        </span>
      </Popup>
    </Marker>
  );
}

export default function ListingsMapCanvas({ pins, pointing, onPoint, onCenter, onOpen, onMove, height }: ListingsMapCanvasProps) {
  const canAnimate = !prefersReducedMotion();
  const bounds: LatLngBoundsExpression = pins.length === 0 ? COUNTRY : pins.map(({ point }) => positionOf(point));
  return (
    <MapContainer
      bounds={bounds}
      boundsOptions={pins.length === 0 ? undefined : { padding: PINS_PADDING, maxZoom: PINS_MAX_ZOOM }}
      className={mapStyles.map}
      style={{ height }}
      scrollWheelZoom={false}
      zoomAnimation={canAnimate}
      fadeAnimation={canAnimate}
      markerZoomAnimation={canAnimate}
    >
      <StreetTiles />
      <NameMap label={pointing === null ? `Map with ${pins.length} ${pins.length === 1 ? "listing" : "listings"}` : `Map for placing ${pointing.title}. Move it with the arrow keys and zoom with plus and minus.`} />
      <StepToPopup size="full" />
      <MeasureWhenShown />
      <PointByHand isPointing={pointing !== null} onPoint={onPoint} onCenter={onCenter} />
      <KeepInView point={pointing?.point ?? null} />
      {pins.map((pin) => <Pin key={pin.id} pin={pin} isQuiet={pointing !== null} onOpen={onOpen} onMove={onMove} />)}
      {pointing !== null && pointing.point !== null && <Marker position={positionOf(pointing.point)} icon={markIcon("sale", "selected")} keyboard={false} title={pointing.title} />}
    </MapContainer>
  );
}
