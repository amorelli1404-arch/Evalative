"use client";

/**
 * components/dashboard/charts/shared.tsx
 *
 * What the workspace charts have in common: measuring their own width (so
 * type and marks are drawn at real pixel sizes instead of being scaled
 * down with the chart on a phone), ONE way of deciding which mark is active
 * (hover, keyboard focus, arrow keys, tap to open and tap again to close),
 * the tooltip that describes it, and the frame around a chart: a caption
 * that says what the axis measures, a "Demo data" label and a legend that
 * switches series on and off.
 *
 * Every chart, SVG or HTML bars, should take its interaction from
 * useActiveMark rather than keeping its own hover state. The rules
 * themselves are pure functions in lib/chartScale.ts.
 */

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode, type RefObject } from "react";
import {
  blurMark, clearedMark, formatChartValue, hoverMark, isMarkStepKey, isTouchPointer, leaveMark, scrubMark, stepActiveKey, tapMark,
  type ChartValueFormat, type MarkState,
} from "../../../lib/chartScale";
import { transitionFor } from "../../../lib/motion";
import { DataTag } from "../states";
import { COLORS, FONT_FAMILY, MOTION, SHADOW, TYPE } from "../theme";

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

export interface MarkProps {
  tabIndex: number;
  onPointerEnter: (event: PointerEvent<Element>) => void;
  onPointerLeave: () => void;
  onPointerDown: (event: PointerEvent<Element>) => void;
  onFocus: () => void;
  onBlur: () => void;
}

export interface ActiveMark<K> {
  /** The mark whose tooltip is open, or null. */
  active: K | null;
  /** True after a tap: the tooltip stays until it is tapped again, Escape, or a tap elsewhere. */
  isPinned: boolean;
  clear: () => void;
  /** Spread onto the chart's root element (the one `containerRef` points at). */
  containerProps: {
    onPointerLeave: () => void;
    onKeyDown: (event: KeyboardEvent<Element>) => void;
  };
  /** Spread onto each mark that can be hovered, focused or tapped on its own (a dot, a bar segment). */
  markProps: (key: K) => MarkProps;
  /**
   * For charts read by position rather than by mark (a line): call from the
   * root's onPointerMove / onPointerDown with the nearest mark's key.
   */
  scrub: (key: K, pointerType: string) => void;
  press: (key: K, pointerType: string) => void;
}

/**
 * Which mark of a chart is active. Hover and focus show a mark; a tap
 * (touch or pen) opens and pins it and a second tap closes it; Left / Right
 * / Home / End step through `keys` in their drawn order; Escape, or a tap
 * outside the chart, closes whatever is open.
 *
 * `keys` may be left empty for charts whose marks are tab stops of their
 * own -- the arrow keys then do nothing and Tab moves between marks.
 */
export function useActiveMark<K extends string | number>(containerRef: RefObject<HTMLElement>, keys: K[] = []): ActiveMark<K> {
  const [state, setState] = useState<MarkState<K>>(() => clearedMark<K>());
  // The mark a finger last went down on: its own jitter must not reopen a tooltip it just closed.
  const pressedKey = useRef<K | null>(null);
  const isPinned = state.isPinned;

  useEffect(() => {
    if (!isPinned) return undefined;
    const closeOnOutsidePress = (event: Event) => {
      const container = containerRef.current;
      if (container && event.target instanceof Node && container.contains(event.target)) return;
      setState(clearedMark<K>());
    };
    document.addEventListener("pointerdown", closeOnOutsidePress);
    return () => document.removeEventListener("pointerdown", closeOnOutsidePress);
  }, [isPinned, containerRef]);

  const clear = () => setState(clearedMark<K>());
  const press = (key: K, pointerType: string) => {
    if (!isTouchPointer(pointerType)) return;
    pressedKey.current = key;
    setState((current) => tapMark(current, key));
  };
  const scrub = (key: K, pointerType: string) => {
    const isTouch = isTouchPointer(pointerType);
    if (isTouch && pressedKey.current === key) return;
    pressedKey.current = null;
    setState(scrubMark(key, isTouch));
  };
  const handleKeyDown = (event: KeyboardEvent<Element>) => {
    if (event.key === "Escape") {
      clear();
      return;
    }
    if (keys.length === 0 || !isMarkStepKey(event.key)) return;
    event.preventDefault();
    setState((current) => ({ active: stepActiveKey(keys, current.active, event.key), isPinned: false }));
  };

  return {
    active: state.active,
    isPinned,
    clear,
    containerProps: { onPointerLeave: () => setState(leaveMark), onKeyDown: handleKeyDown },
    markProps: (key) => ({
      tabIndex: 0,
      onPointerEnter: () => setState((current) => hoverMark(current, key)),
      onPointerLeave: () => setState(leaveMark),
      onPointerDown: (event) => press(key, event.pointerType),
      onFocus: () => setState((current) => hoverMark(current, key)),
      onBlur: () => setState((current) => blurMark(current, key)),
    }),
    scrub,
    press,
  };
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
  /** One line per series or component, formatted here so every chart reads the same. */
  rows?: TooltipRow[];
  children?: ReactNode;
}

export interface TooltipRow {
  key: string;
  label: string;
  /** A number is formatted with `format`; a string is shown as given. */
  value: number | string;
  /** Defaults to "currency". */
  format?: ChartValueFormat;
  /** Swatch colour, matching the mark. */
  color?: string;
}

/** A tooltip's main figure: mono, tabular, in the house currency / percent format. */
export function TooltipValue({ value, format = "currency" }: { value: number | string; format?: ChartValueFormat }) {
  return (
    <span className="block text-sm" style={TYPE.figure}>
      {typeof value === "number" ? formatChartValue(value, format) : value}
    </span>
  );
}

function TooltipRows({ rows }: { rows: TooltipRow[] }) {
  return (
    <>
      {rows.map((row) => (
        <span key={row.key} className="flex items-baseline justify-between gap-4 whitespace-nowrap">
          <span className="flex items-center gap-1.5 text-[13px]" style={{ color: COLORS.inkMuted }}>
            {row.color && <span aria-hidden="true" className="inline-block" style={{ width: 8, height: 2, backgroundColor: row.color }} />}
            {row.label}
          </span>
          <span style={TYPE.figure}>{typeof row.value === "number" ? formatChartValue(row.value, row.format ?? "currency") : row.value}</span>
        </span>
      ))}
    </>
  );
}

export function ChartTooltip({ x, y, chartWidth, title, isWide = false, rows, children }: ChartTooltipProps) {
  const halfWidth = isWide ? WIDE_TOOLTIP_HALF_WIDTH : TOOLTIP_HALF_WIDTH;
  const left = Math.min(Math.max(x, halfWidth), Math.max(halfWidth, chartWidth - halfWidth));
  const opensBelow = y < TOOLTIP_FLIP_BELOW;
  return (
    <div
      className="ws-fade absolute pointer-events-none px-3 py-2 text-[13px]"
      style={{
        left,
        top: opensBelow ? y + TOOLTIP_GAP : y - TOOLTIP_GAP,
        transform: `translate(-50%, ${opensBelow ? "0" : "-100%"})`,
        minWidth: 120,
        width: isWide ? "max-content" : undefined,
        maxWidth: isWide ? undefined : TOOLTIP_HALF_WIDTH * 2,
        backgroundColor: COLORS.raised,
        border: `1px solid ${COLORS.lineStrong}`,
        boxShadow: SHADOW.popover,
        fontFamily: FONT_FAMILY.body,
        color: COLORS.ink,
        animationDuration: `${MOTION.fastMs}ms`,
        zIndex: 5,
      }}
    >
      <span className="block text-[13px] mb-0.5" style={{ color: COLORS.inkMuted }}>{title}</span>
      {rows && <TooltipRows rows={rows} />}
      {children}
    </div>
  );
}

/** One muted line above a chart saying what its axis measures, units included. */
export function AxisCaption({ children }: { children: ReactNode }) {
  return (
    <p className="text-[13px] leading-snug" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.inkMuted }}>
      {children}
    </p>
  );
}

/** The corner label a chart carries whenever it is drawn from demonstration data. */
export function DemoCornerLabel() {
  return <DataTag kind="Demo data" className="flex-none" />;
}

interface ChartFrameProps {
  /** What the axis measures, e.g. "Days on the market so far". */
  caption?: string;
  /** Drawn from demonstration data: adds the "Demo data" corner label. */
  isDemo?: boolean;
  /** A legend or series toggle, shown between the caption and the plot. */
  legend?: ReactNode;
  children: ReactNode;
}

/** The frame every chart sits in: axis caption on the left, demo label on the right, legend, then the plot. */
export function ChartFrame({ caption, isDemo = false, legend, children }: ChartFrameProps) {
  const hasHeader = Boolean(caption) || isDemo;
  return (
    <div className="w-full">
      {hasHeader && (
        <div className="flex items-start justify-between gap-3 mb-2">
          {caption ? <AxisCaption>{caption}</AxisCaption> : <span />}
          {isDemo && <DemoCornerLabel />}
        </div>
      )}
      {legend && <div className="mb-2">{legend}</div>}
      {children}
    </div>
  );
}

export interface SeriesToggleItem {
  key: string;
  label: string;
  color: string;
  isDashed?: boolean;
  /** A figure shown after the label, e.g. the series' end value. */
  value?: string;
  /** Always on: shown as a plain legend entry rather than a button. */
  isLocked?: boolean;
}

interface SeriesToggleProps {
  items: SeriesToggleItem[];
  /** Keys of the series currently switched off. */
  hidden: string[];
  /** Pair with toggleHiddenSeries from lib/chartScale, which never lets the chart empty. */
  onToggle: (key: string) => void;
  /** Names the group for screen readers. */
  label?: string;
}

const SWATCH_WIDTH_PX = 14;

function SeriesSwatch({ item, isOff }: { item: SeriesToggleItem; isOff: boolean }) {
  return (
    <span
      aria-hidden="true"
      className="inline-block flex-none"
      style={{ width: SWATCH_WIDTH_PX, borderTop: `2px ${item.isDashed ? "dashed" : "solid"} ${isOff ? COLORS.inkFaint : item.color}` }}
    />
  );
}

/** A chart legend whose entries switch their series on and off. */
export function SeriesToggle({ items, hidden, onToggle, label = "Series shown" }: SeriesToggleProps) {
  return (
    <ul aria-label={label} className="flex flex-wrap gap-x-5 gap-y-1 text-[13px]" style={{ fontFamily: FONT_FAMILY.body }}>
      {items.map((item) => {
        const isOff = hidden.indexOf(item.key) !== -1;
        const content = (
          <>
            <SeriesSwatch item={item} isOff={isOff} />
            <span style={{ textDecoration: isOff ? "line-through" : undefined }}>{item.label}</span>
            {item.value && !isOff && <span style={{ ...TYPE.figure, color: COLORS.inkMuted }}>{item.value}</span>}
          </>
        );
        return (
          <li key={item.key}>
            {item.isLocked ? (
              <span className="inline-flex items-center gap-2 py-1" style={{ color: COLORS.ink }}>{content}</span>
            ) : (
              <button
                type="button"
                aria-pressed={!isOff}
                onClick={() => onToggle(item.key)}
                className="ws-legend-toggle inline-flex items-center gap-2 py-1"
                style={{ color: isOff ? COLORS.inkFaint : COLORS.ink }}
              >
                {content}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Transition for a mark's own hover feedback (opacity, radius), inside the 150-250ms band. */
export const MARK_TRANSITION = transitionFor(["fill-opacity", "opacity"], "fast");

export const AXIS_TEXT = { fontSize: 13, fontFamily: FONT_FAMILY.mono, fill: COLORS.inkMuted } as const;
