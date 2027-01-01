"use client";

/**
 * components/dashboard/charts/shared.tsx
 *
 * What the workspace charts have in common: measuring their own width (so
 * type and marks are drawn at real pixel sizes instead of being scaled
 * down with the chart on a phone), ONE way of deciding which mark is active
 * (hover, keyboard focus, arrow keys, tap to open and tap again to close),
 * the tooltip that describes it, and the frame around a chart: a caption
 * that says what the axis measures, "Illustrative projection" and "Sample data" labels and a
 * legend that switches series on and off.
 *
 * Every chart, SVG or HTML bars, should take its interaction from
 * useActiveMark rather than keeping its own hover state. The rules
 * themselves are pure functions in lib/chartScale.ts.
 */

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode, type RefObject } from "react";
import { flushSync } from "react-dom";
import {
  blurMark, clearedMark, formatChartValue, hoverMark, isMarkStepKey, isTouchPointer, leaveMark, scrubMark, stepActiveKey, tapMark,
  type ChartValueFormat, type MarkState,
} from "../../../lib/chartScale";
import { DataTag } from "../states";
import { COLORS, SHADOW, TYPE, alpha } from "../theme";
import styles from "./charts.module.css";

/** For a chart in a closed tab, which has no width on screen and yet is printed. Fits a portrait page. */
const PRINT_WIDTH_PX = 640;

/** The element's current content width in pixels; 0 until it has been measured. */
export function useElementWidth<T extends HTMLElement>(): [RefObject<T | null>, number] {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const element = ref.current;
    if (!element) return undefined;
    const observer = new ResizeObserver((entries) => setWidth(Math.round(entries[0].contentRect.width)));
    observer.observe(element);
    // The browser lays out the paper right after this event, without waiting for a scheduled render.
    // A chart in a part that was never opened has not been measured, though the part is open by now.
    const beforePrint = () => flushSync(() => setWidth((current) => current || element.clientWidth || PRINT_WIDTH_PX));
    const afterPrint = () => { if (element.clientWidth === 0) setWidth(0); };
    window.addEventListener("beforeprint", beforePrint);
    window.addEventListener("afterprint", afterPrint);
    return () => {
      observer.disconnect();
      window.removeEventListener("beforeprint", beforePrint);
      window.removeEventListener("afterprint", afterPrint);
    };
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
export function useActiveMark<K extends string | number>(containerRef: RefObject<HTMLElement | null>, keys: K[] = []): ActiveMark<K> {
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
    // The pointer reports every small move; the chart is drawn again only when it reaches another point.
    setState((current) => (current.active === key && current.isPinned === isTouch ? current : scrubMark(key, isTouch)));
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
const TOOLTIP_MIN_WIDTH = 120;
/** Below this much room above the point, the tooltip opens underneath it instead. */
const TOOLTIP_FLIP_BELOW = 24;

export interface TooltipRow {
  key: string;
  label: string;
  /** A number is formatted with `format`; a string is shown as given. */
  value: number | string;
  /** Defaults to "currency". */
  format?: ChartValueFormat;
  /** Swatch colour, matching the mark. */
  color?: string;
  isDashed?: boolean;
}

/** A tooltip's main figure: tabular, in the house currency / percent format. */
export function TooltipValue({ value, format = "currency" }: { value: number | string; format?: ChartValueFormat }) {
  return (
    <span className="block" style={{ ...TYPE.figure, fontSize: "16px", fontWeight: 600, lineHeight: 1.35 }}>
      {typeof value === "number" ? formatChartValue(value, format) : value}
    </span>
  );
}

function TooltipRows({ rows }: { rows: TooltipRow[] }) {
  return (
    <>
      {rows.map((row) => (
        <span key={row.key} className="flex items-center justify-between gap-5 whitespace-nowrap py-0.5">
          <span className="flex items-center gap-2" style={{ color: COLORS.inkMuted }}>
            {row.color && <SeriesSwatch color={row.color} isDashed={row.isDashed} />}
            {row.label}
          </span>
          <span style={{ ...TYPE.figure, fontWeight: 600 }}>{typeof row.value === "number" ? formatChartValue(row.value, row.format ?? "currency") : row.value}</span>
        </span>
      ))}
    </>
  );
}

interface TooltipContent {
  title: string;
  /** Said beside the title, e.g. "Projected". */
  note?: string;
  /** One line per series or component, formatted here so every chart reads the same. */
  rows?: TooltipRow[];
  children?: ReactNode;
}

const TOOLTIP_BOX = {
  ...TYPE.source,
  minWidth: TOOLTIP_MIN_WIDTH,
  backgroundColor: COLORS.raised,
  border: `1px solid ${COLORS.lineStrong}`,
  boxShadow: SHADOW.popover,
  color: COLORS.ink,
  zIndex: 5,
} as const;

function TooltipBody({ title, note, rows, children }: TooltipContent) {
  return (
    <>
      <span className="flex items-baseline justify-between gap-5 mb-1" style={{ color: COLORS.inkMuted }}>
        <span style={{ fontWeight: 600, color: rows ? COLORS.ink : COLORS.inkMuted }}>{title}</span>
        {note && <span>{note}</span>}
      </span>
      {rows && <TooltipRows rows={rows} />}
      {children}
    </>
  );
}

interface ChartTooltipProps extends TooltipContent {
  /** The point the tooltip describes, in the chart's own pixel coordinates. */
  x: number;
  y: number;
  chartWidth: number;
  /** Sizes to its content instead of wrapping -- for one row per series. */
  isWide?: boolean;
}

/** A tooltip over the one mark it describes. */
export function ChartTooltip({ x, y, chartWidth, isWide = false, ...content }: ChartTooltipProps) {
  const halfWidth = isWide ? WIDE_TOOLTIP_HALF_WIDTH : TOOLTIP_HALF_WIDTH;
  const left = Math.min(Math.max(x, halfWidth), Math.max(halfWidth, chartWidth - halfWidth));
  const opensBelow = y < TOOLTIP_FLIP_BELOW;
  return (
    <div
      className={`${styles.tooltip} absolute pointer-events-none px-3 py-2`}
      style={{
        ...TOOLTIP_BOX,
        left,
        top: opensBelow ? y + TOOLTIP_GAP : y - TOOLTIP_GAP,
        transform: `translate(-50%, ${opensBelow ? "0" : "-100%"})`,
        width: isWide ? "max-content" : undefined,
        maxWidth: isWide ? undefined : TOOLTIP_HALF_WIDTH * 2,
      }}
    >
      <TooltipBody {...content} />
    </div>
  );
}

interface GuideTooltipProps extends TooltipContent {
  /** Where the guide stands, in the chart's own pixel coordinates. */
  x: number;
  chartWidth: number;
  side: "left" | "right";
  edge: "top" | "bottom";
  /** Distance from that edge of the chart. */
  inset: number;
}

/**
 * A tooltip beside a vertical guide, clear of the lines it reads. The spacer
 * holds it off the guide and gives way where the chart is too narrow, so the
 * tooltip never leaves the chart.
 */
export function GuideTooltip({ x, chartWidth, side, edge, inset, ...content }: GuideTooltipProps) {
  const distance = (side === "right" ? x : chartWidth - x) + TOOLTIP_GAP;
  return (
    <div className={`absolute inset-x-0 flex pointer-events-none ${side === "right" ? "" : "flex-row-reverse"}`} style={{ [edge]: inset, zIndex: TOOLTIP_BOX.zIndex }}>
      <span aria-hidden="true" className="min-w-0" style={{ flex: `0 1 ${distance}px` }} />
      <div className={`${styles.tooltip} flex-none px-3 py-2`} style={TOOLTIP_BOX}>
        <TooltipBody {...content} />
      </div>
    </div>
  );
}

/** One muted line above a chart saying what its axis measures, units included. */
export function AxisCaption({ children }: { children: ReactNode }) {
  return (
    <p style={{ ...TYPE.source, color: COLORS.inkMuted }}>
      {children}
    </p>
  );
}

/** The corner label a chart carries whenever it is drawn from demonstration data. */
export function DemoCornerLabel() {
  return <DataTag kind="Sample data" className="flex-none" />;
}

/** The corner label of a chart of what could happen, so it is never read as what did. Dashed, like the outer cases it holds. */
export function ProjectedCornerLabel() {
  return (
    <span className="flex-none whitespace-nowrap px-1.5 py-px" style={{ ...TYPE.eyebrow, lineHeight: 1.4, color: COLORS.slate, borderRadius: 6, border: `1px dashed ${alpha(COLORS.slate, 0.7)}` }}>
      Illustrative projection
    </span>
  );
}

interface ChartFrameProps {
  /** What the axis measures, e.g. "Days on the market so far". */
  caption?: string;
  /** Drawn from assumptions about the years ahead: adds the "Illustrative projection" corner label. */
  isProjected?: boolean;
  /** Drawn from demonstration data: adds the "Sample data" corner label. */
  isDemo?: boolean;
  /** A legend or series toggle, shown between the caption and the plot. */
  legend?: ReactNode;
  children: ReactNode;
}

/** The frame every chart sits in: axis caption on the left, its labels on the right, legend, then the plot. */
export function ChartFrame({ caption, isProjected = false, isDemo = false, legend, children }: ChartFrameProps) {
  const hasHeader = Boolean(caption) || isDemo || isProjected;
  return (
    <div className="w-full">
      {hasHeader && (
        <div className="flex items-start justify-between gap-3 mb-2">
          {caption ? <AxisCaption>{caption}</AxisCaption> : <span />}
          <span className="flex flex-none flex-wrap justify-end gap-1.5">
            {isProjected && <ProjectedCornerLabel />}
            {isDemo && <DemoCornerLabel />}
          </span>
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
  hidden?: string[];
  /** Pair with toggleHiddenSeries from lib/chartScale, which never lets the chart empty. Left out, every entry is plain text. */
  onToggle?: (key: string) => void;
  /** Names the group for screen readers. */
  label?: string;
}

const SWATCH_WIDTH_PX = 14;

/** A short piece of the line itself: its color, and dashed when it is. */
export function SeriesSwatch({ color, isDashed = false }: { color: string; isDashed?: boolean }) {
  return <span aria-hidden="true" className="inline-block flex-none" style={{ width: SWATCH_WIDTH_PX, borderTop: `2px ${isDashed ? "dashed" : "solid"} ${color}` }} />;
}

/** A chart legend. With `onToggle` its entries switch their series on and off. */
export function SeriesToggle({ items, hidden = [], onToggle, label = "Series shown" }: SeriesToggleProps) {
  return (
    <ul aria-label={label} className="flex flex-wrap gap-x-5 gap-y-1" style={TYPE.caption}>
      {items.map((item) => {
        const isOff = hidden.indexOf(item.key) !== -1;
        const content = (
          <>
            <SeriesSwatch color={isOff ? COLORS.inkFaint : item.color} isDashed={item.isDashed} />
            <span style={{ textDecoration: isOff ? "line-through" : undefined }}>{item.label}</span>
            {item.value && !isOff && <span style={{ ...TYPE.figure, fontWeight: 600, color: COLORS.ink }}>{item.value}</span>}
          </>
        );
        // An entry that switches its line on and off is tall enough for a finger; plain text need not be.
        const isButton = !item.isLocked && onToggle !== undefined;
        const entry = `inline-flex items-center gap-2 ${isButton ? "min-h-[44px]" : "min-h-[32px]"}`;
        return (
          <li key={item.key}>
            {item.isLocked || !onToggle ? (
              <span className={entry} style={{ color: item.value ? COLORS.inkMuted : COLORS.ink }}>{content}</span>
            ) : (
              <button
                type="button"
                aria-pressed={!isOff}
                onClick={() => onToggle(item.key)}
                className={`ws-legend-toggle ${entry}`}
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

export const AXIS_TEXT = { fontSize: 14, fontFamily: TYPE.figure.fontFamily, fill: COLORS.inkMuted, style: { fontVariantNumeric: TYPE.figure.fontVariantNumeric } } as const;
