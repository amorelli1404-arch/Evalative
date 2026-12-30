/** components/dashboard/market/layerMarks.ts: how the homes of each map layer are drawn, for the map and for the list beside it. Apart from MarketMap.tsx, which must not be loaded on the server. */

import { HOME_LAYER_KEYS, type HomeLayer, type MapArea, type MapHome, type Place } from "../../../lib/marketMap";
import type { MarkKind } from "../mapMarks";

export const LAYER_MARK: Record<HomeLayer, MarkKind> = { comparables: "match", reduced: "reduced", fresh: "fresh", competitors: "sale", sold: "sold", lookup: "rental" };
/** What a home in several layers is drawn as: the first of these that is on. */
const MARK_ORDER: readonly HomeLayer[] = ["comparables", "reduced", "fresh", "competitors", "sold", "lookup"];

export const markOf = ({ layers }: MapHome, shown: readonly HomeLayer[]): MarkKind =>
  LAYER_MARK[MARK_ORDER.find((layer) => shown.includes(layer) && layers.includes(layer)) ?? HOME_LAYER_KEYS[0]];

export interface ShownArea extends MapArea {
  place: Place;
  /** 1 to 5, by where its figure is between the lowest and the highest; null without one. */
  strength: number | null;
}

export const areaId = (area: string): string => `area:${area}`;
