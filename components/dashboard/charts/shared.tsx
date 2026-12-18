"use client";

/**
 * components/dashboard/charts/shared.tsx
 *
 * What the workspace charts have in common: measuring their own width (so
 * type and marks are drawn at real pixel sizes instead of being scaled
 * down with the chart on a phone) and the tooltip.
 */

import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { COLORS, FONT_FAMILY } from "../theme";

/** The element's current content width in pixels; 0 until it has been measured. */
export function useElementWidth<T extends HTMLElement>(): [RefObject<T>, number] {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const element = ref.current;
    if (!element) return undefined;
    const observer = new ResizeObserver((entries) => setWidth(Math.round(entries[0].contentRect.width)));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return [ref, width];
}

const TOOLTIP_HALF_WIDTH = 84;
/** Tooltips listing several series size to their rows; this is the room reserved for them at the chart edges. */
const WIDE_TOOLTIP_HALF_WIDTH = 108;
const TOOLTIP_GAP = 12;
/** Below this much room above the point, the tooltip opens underneath it instead. */
const TOOLTIP_FLIP_BELOW = 24;

interface ChartTooltipProps {
  /** The point the tooltip describes, in the chart's own pixel coordinates. */
  x: number;
  y: number;
  chartWidth: number;
  title: string;
  /** Sizes to its content instead of wrapping -- for one row per series. */
  isWide?: boolean;
  children: ReactNode;
}

export function ChartTooltip({ x, y, chartWidth, title, isWide = false, children }: ChartTooltipProps) {
  const halfWidth = isWide ? WIDE_TOOLTIP_HALF_WIDTH : TOOLTIP_HALF_WIDTH;
  const left = Math.min(Math.max(x, halfWidth), Math.max(halfWidth, chartWidth - halfWidth));
  const opensBelow = y < TOOLTIP_FLIP_BELOW;
  return (
    <div
      className="ws-fade absolute pointer-events-none px-3 py-2 text-xs"
      style={{
        left,
        top: opensBelow ? y + TOOLTIP_GAP : y - TOOLTIP_GAP,
        transform: `translate(-50%, ${opensBelow ? "0" : "-100%"})`,
        minWidth: 120,
        width: isWide ? "max-content" : undefined,
        maxWidth: isWide ? undefined : TOOLTIP_HALF_WIDTH * 2,
        backgroundColor: COLORS.raised,
        border: `1px solid ${COLORS.lineStrong}`,
        boxShadow: "0 8px 24px rgba(0,0,0,0.35)",
        fontFamily: FONT_FAMILY.body,
        color: COLORS.ink,
        animationDuration: "140ms",
        zIndex: 5,
      }}
    >
      <span className="block text-[10.5px] mb-0.5" style={{ color: COLORS.inkMuted }}>{title}</span>
      {children}
    </div>
  );
}

export const AXIS_TEXT = { fontSize: 10, fontFamily: FONT_FAMILY.mono, fill: COLORS.inkMuted } as const;
