/**
 * lib/tooltipPlacement.ts
 *
 * Where a tooltip goes so that it stays on screen: centered under the word
 * it explains, pulled in from either edge of the viewport, and flipped
 * above the word when there is no room below. A bar fixed to the top or the
 * bottom of the viewport is no room. Pure arithmetic in viewport
 * pixels, for a tooltip that is positioned with `position: fixed`.
 */

export interface TooltipAnchor {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface TooltipViewport {
  width: number;
  height: number;
  /** How much of the top and of the bottom a bar covers. */
  topBar?: number;
  bottomBar?: number;
}

export interface TooltipPlacement {
  left: number;
  top: number;
  width: number;
  side: "below" | "above";
}

/** Widest a tooltip gets. */
export const TOOLTIP_MAX_WIDTH = 288;
/** Space kept between the tooltip and the viewport's edges. */
export const TOOLTIP_MARGIN = 12;
/** Space between the word and its tooltip. */
export const TOOLTIP_GAP = 6;

const clamp = (value: number, min: number, max: number): number => Math.min(Math.max(value, min), Math.max(min, max));

/** The widest the tooltip may be in this viewport. */
export function tooltipWidth(viewportWidth: number): number {
  return Math.max(0, Math.min(TOOLTIP_MAX_WIDTH, viewportWidth - TOOLTIP_MARGIN * 2));
}

/**
 * Position for a tooltip of `tooltipHeight` anchored to `anchor`. It goes
 * below unless it would run off the bottom and there is more room above.
 */
export function placeTooltip(anchor: TooltipAnchor, tooltipHeight: number, viewport: TooltipViewport): TooltipPlacement {
  const width = tooltipWidth(viewport.width);
  const centered = anchor.left + anchor.width / 2 - width / 2;
  const left = clamp(centered, TOOLTIP_MARGIN, viewport.width - TOOLTIP_MARGIN - width);

  const anchorBottom = anchor.top + anchor.height;
  const topEdge = viewport.topBar ?? 0;
  const roomBelow = viewport.height - (viewport.bottomBar ?? 0) - anchorBottom;
  const roomAbove = anchor.top - topEdge;
  const needed = tooltipHeight + TOOLTIP_GAP + TOOLTIP_MARGIN;
  const side = roomBelow < needed && roomAbove > roomBelow ? "above" : "below";
  const top = side === "below" ? anchorBottom + TOOLTIP_GAP : Math.max(topEdge + TOOLTIP_MARGIN, anchor.top - TOOLTIP_GAP - tooltipHeight);

  return { left, top, width, side };
}
