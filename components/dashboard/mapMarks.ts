/**
 * components/dashboard/mapMarks.ts
 *
 * The marks the listings map draws, by shape first and color second: a
 * circle for a sale listing, a diamond for a rental and a house for the home
 * in the middle. The market map adds a square for a home that sold, a
 * triangle pointing down for a lower price, a star for a new listing and a
 * plate with a check for a comparable sale. The map, its key and the listing rows all draw them from
 * here, so a mark means the same thing wherever it appears.
 */

import { COLORS } from "./theme";

export type MarkKind = "home" | "sale" | "rental" | "sold" | "reduced" | "fresh" | "match";

/** On a 24-unit grid. The house is a plate with the house cut out of it. */
export const MARK_PATH: Record<MarkKind, string> = {
  home: "M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5zM12 6.2 5.8 11.4v6.4h4.3v-4h3.8v4h4.3v-6.4z",
  sale: "M12 3.5a8.5 8.5 0 1 0 0 17a8.5 8.5 0 0 0 0-17z",
  rental: "M12 2 22 12 12 22 2 12z",
  sold: "M4.5 4.5h15v15h-15z",
  reduced: "M2 4h20L12 21z",
  fresh: "M12 1.5 15.1 8.6 22.8 9.3 17 14.4 18.7 22 12 18 5.3 22 7 14.4 1.2 9.3 8.9 8.6z",
  match: "M3 3h18v18H3zM10.3 17.2 18.4 9l-2-2-6.1 6.2-2.7-2.7-2 2z",
};

export const MARK_COLOR: Record<MarkKind, string> = { home: COLORS.accent, sale: COLORS.moss, rental: COLORS.ochre, sold: COLORS.slate, reduced: COLORS.ochre, fresh: COLORS.goldLight, match: COLORS.accent };

interface MarkStyle {
  sizePx: number;
  /** The chosen listing: a light outline around a larger mark. */
  isSelected?: boolean;
}

const OUTLINE = { plain: 2, selected: 3 } as const;

/** The mark as markup, for Leaflet, which takes its icons as a string. Built from the constants above only. */
export function markMarkup(kind: MarkKind, { sizePx, isSelected = false }: MarkStyle): string {
  const outline = isSelected ? COLORS.ink : COLORS.canvas;
  const width = isSelected ? OUTLINE.selected : OUTLINE.plain;
  return `<svg aria-hidden="true" width="${sizePx}" height="${sizePx}" viewBox="-2 -2 28 28" style="display:block"><path d="${MARK_PATH[kind]}" fill="${MARK_COLOR[kind]}" fill-rule="evenodd" stroke="${outline}" stroke-width="${width}" stroke-linejoin="round" paint-order="stroke"/></svg>`;
}
