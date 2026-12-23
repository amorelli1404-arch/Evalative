/**
 * lib/guidePlacement.ts
 *
 * Where a step of the Quick guide stands on the screen: beside the control it
 * explains when there is room on any side, otherwise in the bottom corner, or
 * just above the bottom bar on a phone. Also how far the page has to scroll
 * for control and tooltip to fit together, and the ring around the control.
 * Pure arithmetic in viewport pixels.
 */

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** The part of the screen between the bars at its top and bottom. */
export interface FreeArea {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export type GuideSide = "right" | "below" | "above" | "left";

export interface GuidePlacement {
  left: number;
  top: number;
  side: GuideSide | "docked";
  /** Where along its edge the tooltip points at the control. Null when it does not stand beside it. */
  arrow: number | null;
}

/** Space kept between the tooltip and the edges of the free area. */
export const GUIDE_MARGIN = 12;
/** Space between the control and its tooltip, the ring included. */
export const GUIDE_GAP = 16;
/** How far the ring stands off the control. */
export const RING_PAD = 6;
/** The arrow keeps clear of the tooltip's round corners. */
const ARROW_INSET = 22;
/** Narrower than this the docked tooltip is centered, not in the corner. */
const CORNER_FROM_PX = 640;
const SIDES: readonly GuideSide[] = ["right", "below", "above", "left"];

const clamp = (value: number, min: number, max: number): number => Math.min(Math.max(value, min), Math.max(min, max));
const right = (box: Box): number => box.left + box.width;
const bottom = (box: Box): number => box.top + box.height;

type Size = Pick<Box, "width" | "height">;

function hasRoom(side: GuideSide, target: Box, tip: Size, area: FreeArea): boolean {
  switch (side) {
    case "right": return area.right - GUIDE_MARGIN - right(target) - GUIDE_GAP >= tip.width;
    case "left": return target.left - GUIDE_GAP - area.left - GUIDE_MARGIN >= tip.width;
    case "below": return area.bottom - GUIDE_MARGIN - bottom(target) - GUIDE_GAP >= tip.height;
    case "above": return target.top - GUIDE_GAP - area.top - GUIDE_MARGIN >= tip.height;
  }
}

/**
 * Along the control. By a much larger one it goes to the far end, because
 * what the reader watches while changing a number stands at the near end.
 */
const along = (start: number, length: number, tipLength: number): number =>
  length > tipLength * 1.5 ? start + length - tipLength : start + (length - tipLength) / 2;

function placeBeside(side: GuideSide, target: Box, tip: Size, area: FreeArea): GuidePlacement {
  const isSideways = side === "right" || side === "left";
  const visibleTop = Math.max(target.top, area.top);
  const visibleHeight = Math.max(0, Math.min(bottom(target), area.bottom) - visibleTop);
  const wantedLeft = isSideways ? (side === "right" ? right(target) + GUIDE_GAP : target.left - GUIDE_GAP - tip.width) : along(target.left, target.width, tip.width);
  const wantedTop = isSideways ? along(visibleTop, visibleHeight, tip.height) : side === "below" ? bottom(target) + GUIDE_GAP : target.top - GUIDE_GAP - tip.height;
  const left = clamp(wantedLeft, area.left + GUIDE_MARGIN, area.right - GUIDE_MARGIN - tip.width);
  const top = clamp(wantedTop, area.top + GUIDE_MARGIN, area.bottom - GUIDE_MARGIN - tip.height);
  const points = isSideways ? visibleTop + visibleHeight / 2 - top : target.left + target.width / 2 - left;
  // Pushed away from a control that is out of sight, it has nothing to point at.
  const isBeside = isSideways ? visibleHeight > 0 : top === wantedTop;
  return { left, top, side, arrow: isBeside ? clamp(points, ARROW_INSET, (isSideways ? tip.height : tip.width) - ARROW_INSET) : null };
}

function dock(tip: Size, area: FreeArea): GuidePlacement {
  const width = area.right - area.left;
  const left = width < CORNER_FROM_PX ? area.left + (width - tip.width) / 2 : area.right - GUIDE_MARGIN - tip.width;
  return { left: Math.max(area.left, left), top: Math.max(area.top, area.bottom - GUIDE_MARGIN - tip.height), side: "docked", arrow: null };
}

/** Beside `target` on the first side with room, in the corner without one or without a target. */
export function placeGuide(target: Box | null, tip: Size, area: FreeArea): GuidePlacement {
  if (target === null) return dock(tip, area);
  const side = SIDES.find((candidate) => hasRoom(candidate, target, tip, area));
  return side === undefined ? dock(tip, area) : placeBeside(side, target, tip, area);
}

/**
 * How far to scroll down (negative: up) so that the control is in view with
 * its tooltip beside it: no further than needed, and 0 when it already is.
 */
export function guideScrollBy(target: Box, tip: Size, area: FreeArea): number {
  const top = area.top + GUIDE_MARGIN + RING_PAD;
  const isInView = target.top >= top && bottom(target) <= area.bottom - GUIDE_MARGIN - RING_PAD;
  if (isInView && (hasRoom("right", target, tip, area) || hasRoom("left", target, tip, area))) return 0;
  // Under the control the tooltip leaves what comes before it, the title of the page above all, in sight.
  const forTipBelow = Math.ceil(bottom(target) + GUIDE_GAP + tip.height + GUIDE_MARGIN - area.bottom);
  const isTooFar = target.top - forTipBelow < top;
  if (target.top < top || isTooFar) return target.top - top;
  return Math.max(0, forTipBelow);
}

/** The ring around a control, kept off the edges of the screen. */
export function ringAround(target: Box, viewportWidth: number): Box {
  const left = Math.max(1, target.left - RING_PAD);
  const end = Math.min(viewportWidth - 1, right(target) + RING_PAD);
  return { left, top: target.top - RING_PAD, width: Math.max(0, end - left), height: target.height + RING_PAD * 2 };
}
