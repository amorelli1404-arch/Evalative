"use client";

/**
 * components/dashboard/mapParts.tsx
 *
 * What every map of the workspace is made of: the OpenStreetMap tiles, the
 * marks as icons, its name for screen readers, and popups that keep clear of
 * the edges. Leaflet reads `window` when it loads, so import this only from a
 * map that is itself loaded with ssr:false.
 */

import "leaflet/dist/leaflet.css";
import { divIcon, type DivIcon } from "leaflet";
import { useEffect } from "react";
import { TileLayer, useMap, useMapEvents } from "react-leaflet";
import { prefersReducedMotion } from "../../lib/motion";
import styles from "./ComparableSalesMap.module.css";
import { markMarkup, type MarkKind } from "./mapMarks";

export type Position = [number, number];

const MARK_PX = { home: 30, listing: 20, selected: 30 } as const;
/** The box around a mark, so a small mark is still easy to press. */
export const PRESS_PX = 30;

export type MarkState = "plain" | "quiet" | "selected";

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

export function StreetTiles() {
  return (
    <TileLayer
      attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
    />
  );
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
export const POPUP_WIDTH = { full: 300, compact: 150 } as const;
/** Room kept around an open popup's marker, in pixels: half the popup's width at the sides, its height above. */
const POPUP_ROOM = {
  full: { paddingTopLeft: [160, 140], paddingBottomRight: [160, 20] },
  compact: { paddingTopLeft: [100, 130], paddingBottomRight: [100, 10] },
} satisfies Record<string, Record<string, [number, number]>>;

/** Keeps an opened popup clear of the zoom buttons and of what a page lays over the top edge. A compact map has no such room. */
export const POPUP_EDGE = { full: [56, 48], compact: [5, 5] } satisfies Record<string, [number, number]>;

/** Leaflet always glides to fit a popup. With reduced motion that is switched off, so the map is moved in one step instead. */
export function StepToPopup({ size }: { size: keyof typeof POPUP_ROOM }) {
  const map = useMapEvents({
    popupopen: ({ popup }) => {
      const position = popup.getLatLng();
      if (position && prefersReducedMotion()) map.panInside(position, { ...POPUP_ROOM[size], animate: false });
    },
  });
  return null;
}
