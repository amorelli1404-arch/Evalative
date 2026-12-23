"use client";

/**
 * components/dashboard/states.tsx
 *
 * The two shared in-between states of a data-backed section: waiting for
 * the data, and failing to get it. Loading shows quiet placeholder bars in
 * roughly the shape of what is coming and announces itself to screen
 * readers (Skeleton when the shape of the result is known, LoadingState
 * otherwise), and waits a moment before appearing so a fast answer never
 * flashes; an error says what failed and, when the section can ask again,
 * offers to.
 *
 * It also holds the marks that say what KIND of figure the reader is
 * looking at -- external data, an estimate, their own figure, or sample
 * data -- so a sample figure is labelled the same way wherever it appears and
 * is never attributed to a real provider.
 */

import type { CSSProperties, ReactNode } from "react";
import { formatSourceLine } from "../../lib/sourceMeta";
import { COLORS, RADIUS, TYPE, alpha } from "./theme";

/** Placeholder bar widths, as a repeating pattern so blocks do not look like a solid slab. */
const BAR_WIDTHS = ["72%", "94%", "58%", "86%", "66%"];
const STAGGER_MS = 110;

/** The frame of a message about the figures: one soft fill and one edge, in the color of what it says. */
export function noticeFrame(color: string): CSSProperties {
  // The tint lies on the panel color, so a notice stays readable over the picture on the home page.
  const tint = alpha(color, 0.08);
  return { background: `linear-gradient(${tint}, ${tint}), ${COLORS.paper}`, border: `1px solid ${alpha(color, 0.32)}`, borderRadius: "var(--ws-radius-panel)" };
}

interface LoadingStateProps {
  /** What is loading, e.g. "Loading market data". Shown and announced. */
  label: string;
  /** Number of placeholder bars. */
  lines?: number;
}

export function LoadingState({ label, lines = 4 }: LoadingStateProps) {
  return (
    <div role="status" aria-live="polite" className="ws-wait max-w-2xl">
      <p className="mb-4" style={{ ...TYPE.eyebrow, color: COLORS.inkMuted }}>
        {label}…
      </p>
      <div aria-hidden="true" className="flex flex-col gap-3">
        {Array.from({ length: lines }, (_, i) => (
          <div key={i} className="ws-skeleton" style={{ height: i === 0 ? 22 : 10, width: BAR_WIDTHS[i % BAR_WIDTHS.length], backgroundColor: COLORS.raised, animationDelay: `${i * STAGGER_MS}ms` }} />
        ))}
      </div>
    </div>
  );
}

/** How a skeleton is laid out: a strip of figures, a table, a list of label and value rows, a row of cards, a chart, or a property's header with its picture. */
export type SkeletonVariant = "strip" | "table" | "rows" | "cards" | "chart" | "header";

interface SkeletonShapeProps {
  variant: SkeletonVariant;
  /** Table and list rows. */
  rows?: number;
  /** Figures in a strip, or columns in a table. */
  columns?: number;
}

const SKELETON_RULE = `1px solid ${COLORS.hairline}`;
const CELL_WIDTHS = ["64%", "48%", "72%", "40%", "56%"];

function SkeletonBar({ width, height = 10, order }: { width: string; height?: number; order: number }) {
  return <div className="ws-skeleton" style={{ width, height, borderRadius: Math.min(6, height / 2), backgroundColor: COLORS.raised, animationDelay: `${(order % BAR_WIDTHS.length) * STAGGER_MS}ms` }} />;
}

const CHART_SKELETON_BARS = [46, 62, 54, 70, 66, 82, 76, 92];
const CHART_SKELETON_HEIGHT = 220;

function CardsSkeleton({ count }: { count: number }) {
  return (
    <div aria-hidden="true" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="ws-panel flex flex-col gap-4 p-4 md:p-6">
          <SkeletonBar width="56%" height={16} order={i} />
          <SkeletonBar width="42%" height={28} order={i} />
          <SkeletonBar width="88%" order={i + 1} />
          <SkeletonBar width="70%" order={i + 2} />
        </div>
      ))}
    </div>
  );
}

function ChartSkeleton() {
  return (
    <div aria-hidden="true" className="flex items-end gap-2" style={{ height: CHART_SKELETON_HEIGHT, borderBottom: SKELETON_RULE }}>
      {CHART_SKELETON_BARS.map((percent, i) => (
        <div key={i} className="ws-skeleton flex-1" style={{ height: `${percent}%`, borderRadius: "6px 6px 0 0", backgroundColor: COLORS.raised, animationDelay: `${i * STAGGER_MS}ms` }} />
      ))}
    </div>
  );
}

function HeaderSkeleton() {
  return (
    <div aria-hidden="true" className="ws-hero ws-panel overflow-hidden">
      <div className="ws-hero-visual ws-skeleton lg:order-2" style={{ backgroundColor: COLORS.raised }} />
      <div className="flex flex-col gap-4 p-4 md:p-5 lg:order-1">
        <SkeletonBar width="38%" order={0} />
        <SkeletonBar width="62%" height={32} order={1} />
        <SkeletonBar width="54%" order={2} />
        <div className="ws-hero-figures">
          {[0, 1, 2].map((i) => (
            <div key={i} className="ws-hero-figure flex flex-col gap-3">
              <SkeletonBar width="50%" order={i} />
              <SkeletonBar width="74%" height={28} order={i} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * Placeholder bars in the shape of what is loading. Decorative: hidden from
 * screen readers, so put it inside a Skeleton, which says what is loading.
 */
export function SkeletonShape({ variant, rows = 3, columns = 4 }: SkeletonShapeProps) {
  if (variant === "header") return <HeaderSkeleton />;
  if (variant === "chart") return <ChartSkeleton />;
  if (variant === "cards") return <CardsSkeleton count={columns} />;
  if (variant === "strip") {
    return (
      <div aria-hidden="true" className="ws-stats">
        {Array.from({ length: columns }, (_, i) => (
          <div key={i} className="flex flex-col gap-3">
            <SkeletonBar width="52%" order={i} />
            <SkeletonBar width="68%" height={24} order={i} />
          </div>
        ))}
      </div>
    );
  }
  if (variant === "rows") {
    return (
      <div aria-hidden="true">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="flex items-center justify-between gap-6 py-4" style={{ borderTop: SKELETON_RULE }}>
            <SkeletonBar width={CELL_WIDTHS[i % CELL_WIDTHS.length]} order={i} />
            <SkeletonBar width="18%" order={i} />
          </div>
        ))}
      </div>
    );
  }
  const template = { gridTemplateColumns: `2fr repeat(${Math.max(0, columns - 1)}, minmax(0, 1fr))` };
  return (
    <div aria-hidden="true">
      <div className="hidden sm:grid gap-x-6 pb-3" style={template}>
        {Array.from({ length: columns }, (_, c) => <SkeletonBar key={c} width="44%" height={8} order={c} />)}
      </div>
      {Array.from({ length: rows }, (_, r) => (
        <div key={r} className="grid gap-x-6 py-4" style={{ ...template, borderTop: SKELETON_RULE }}>
          {Array.from({ length: columns }, (_, c) => (
            <div key={c} className={c === 0 ? undefined : "hidden sm:block"}>
              <SkeletonBar width={c === 0 ? CELL_WIDTHS[r % CELL_WIDTHS.length] : "56%"} height={c === 0 ? 14 : 10} order={r} />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

interface SkeletonProps extends Partial<SkeletonShapeProps> {
  /** What is loading, e.g. "Loading your properties". Announced, not shown. */
  label: string;
  /** One or more SkeletonShapes, when the content has several parts. Replaces `variant`. */
  children?: ReactNode;
}

/**
 * A loading state shaped like the table, figure strip or list that will
 * replace it, so the page does not jump when the data arrives. The shapes
 * are hidden from screen readers; the label is what gets announced.
 */
export function Skeleton({ label, variant = "rows", rows, columns, children }: SkeletonProps) {
  return (
    <div role="status" aria-live="polite" className="ws-wait flex flex-col gap-6">
      <span className="sr-only">{label}…</span>
      {children ?? <SkeletonShape variant={variant} rows={rows} columns={columns} />}
    </div>
  );
}

interface EmptyStateProps {
  /** Names what belongs here, as an invitation. */
  title: string;
  /** One or two sentences on what will appear and how to make it appear. */
  children: ReactNode;
  /** A control that fills the space, e.g. a TextAction or PrimaryButton. */
  action?: ReactNode;
}

/** A space with nothing in it yet: says what belongs there and how to fill it. */
export function EmptyState({ title, children, action }: EmptyStateProps) {
  return (
    <div className="p-4 md:p-6" style={{ backgroundColor: COLORS.inset, border: `1px dashed ${COLORS.lineStrong}`, borderRadius: "var(--ws-radius-panel)" }}>
      <p style={{ ...TYPE.subTitle, color: COLORS.ink }}>{title}</p>
      <p className="mt-1.5 max-w-2xl" style={{ ...TYPE.body, color: COLORS.inkMuted }}>{children}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

interface UnavailableStateProps {
  /** What is missing, e.g. "Sold prices". */
  what: string;
  /** Why it is missing and what is shown instead, if anything. */
  children: ReactNode;
}

/** Data the workspace has no source for. Said plainly, in place of an invented figure. */
export function UnavailableState({ what, children }: UnavailableStateProps) {
  return (
    <div className="p-4" style={noticeFrame(COLORS.slate)}>
      <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
        <span className="px-1.5 py-px" style={{ ...TYPE.eyebrow, lineHeight: 1.4, color: COLORS.slate, borderRadius: 6, border: `1px solid ${alpha(COLORS.slate, 0.5)}` }}>Not available</span>
        <span style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>{what}</span>
      </p>
      <p className="mt-1.5 max-w-3xl" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{children}</p>
    </div>
  );
}

interface ErrorStateProps {
  /** What could not be loaded, as a full sentence. */
  message: string;
  /** Asks for the data again. Leave out when the section has no way to, or when asking again cannot help. */
  onRetry?: () => void;
  /** What still works, and what the reader can do instead. Defaults to saying nothing was made up in its place. */
  children?: ReactNode;
  /** Other ways forward, beside "Try again". */
  actions?: ReactNode;
}

export function ErrorState({ message, onRetry, children = "Nothing is shown in its place rather than a guess.", actions }: ErrorStateProps) {
  return (
    <div role="alert" className="p-4" style={noticeFrame(COLORS.clay)}>
      <p style={{ ...TYPE.body, fontWeight: 600, lineHeight: 1.45, color: COLORS.ink }}>{message}</p>
      <div className="mt-1 max-w-3xl" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{children}</div>
      {(onRetry || actions) && (
        <div className="no-print mt-3 flex flex-wrap items-center gap-2">
          {onRetry && (
            <button type="button" onClick={onRetry} className="ws-secondary px-3.5 min-h-[40px] text-sm">
              Try again
            </button>
          )}
          {actions}
        </div>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------------
 * Provenance: what kind of figure this is, and where it came from.
 * ------------------------------------------------------------------ */

/** The four kinds of figure the workspace shows, as lib/figureKinds.ts names them. The words are the label; color only supports them. */
export type DataTagKind = "External data" | "Estimate" | "Your figure" | "Sample data";

export const DATA_TAG_COLOR: Record<DataTagKind, string> = {
  "External data": COLORS.moss,
  Estimate: COLORS.slate,
  "Your figure": COLORS.accent,
  "Sample data": COLORS.ochre,
};

interface DataTagProps {
  kind: DataTagKind;
  className?: string;
}

/** A small outlined tag naming the kind of figure beside it. */
export function DataTag({ kind, className = "" }: DataTagProps) {
  const color = DATA_TAG_COLOR[kind];
  return (
    <span
      className={`inline-block whitespace-nowrap px-1.5 py-px ${className}`}
      style={{ ...TYPE.eyebrow, lineHeight: 1.4, color, borderRadius: 6, border: `1px solid ${alpha(color, 0.5)}` }}
    >
      {kind}
    </span>
  );
}

interface StatusDotProps {
  color: string;
  /** Diameter in pixels. */
  size?: number;
  /** What the dot means, for screen readers. Leave out when adjacent text already says it. */
  label?: string;
  className?: string;
}

const DEFAULT_DOT_PX = 6;

/** The one round status mark, so dots are the same size and shape everywhere. */
export function StatusDot({ color, size = DEFAULT_DOT_PX, label, className = "" }: StatusDotProps) {
  const a11y = label ? ({ role: "img", "aria-label": label } as const) : ({ "aria-hidden": true } as const);
  return (
    <span
      {...a11y}
      className={`inline-block flex-none ${className}`}
      style={{ width: size, height: size, borderRadius: RADIUS.dot, backgroundColor: color }}
    />
  );
}

export interface SourceLineProps {
  /** Who the figure comes from, e.g. "RentCast". */
  source: string;
  /** ISO date or timestamp the figure is as of. Left out or null reads "date not reported". */
  asOf?: string | null;
  /** What the figure cannot tell the reader, as a full sentence. */
  limitation?: string | null;
  /** Demonstration data: tagged, never dated, and named only as NOT from the source. */
  isDemo?: boolean;
  className?: string;
}

/**
 * The structured provenance line under a figure, table or chart:
 * "Source: RentCast · as of Jun 12, 2026. Limitation." For sample data it
 * reads "Sample data · not from RentCast" behind a Sample data tag instead.
 * The wording comes from lib/sourceMeta so every note reads the same way.
 */
export function SourceLine({ source, asOf = null, limitation = null, isDemo = false, className = "" }: SourceLineProps) {
  const line = formatSourceLine({ source: source.trim(), asOf: isDemo ? null : asOf, limitation, isDemo });
  const note = limitation ? limitation.trim() : "";
  // The tag already says "Sample data"; the sentence after it does not repeat it.
  const text = isDemo ? line.replace(/^Sample data( · )?/, "") : line;
  const sentence = [text, note].filter((part) => part !== "").map((part) => (/[.!?]$/.test(part) ? part : `${part}.`)).join(" ");
  return (
    <p className={`flex flex-wrap items-baseline gap-x-2 gap-y-1 ${className}`} style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
      {isDemo && <DataTag kind="Sample data" />}
      {sentence !== "" && <span>{sentence.charAt(0).toUpperCase() + sentence.slice(1)}</span>}
    </p>
  );
}

export const DEMO_NOTICE_TEXT = "These figures are made up for the sample home. Connecting a property replaces them with its own data.";

interface DemoNoticeProps {
  /** One calm sentence. Defaults to DEMO_NOTICE_TEXT. */
  children?: ReactNode;
  /** What the reader can do about it, as text links at the end of the notice. */
  action?: ReactNode;
  className?: string;
}

/** The banner above anything running on demonstration data: the tag, one sentence and the way out of it. */
export function DemoNotice({ children = DEMO_NOTICE_TEXT, action, className = "" }: DemoNoticeProps) {
  return (
    <div role="note" className={`flex flex-wrap items-baseline gap-x-3 gap-y-1 px-4 py-3 ${className}`} style={noticeFrame(COLORS.ochre)}>
      <DataTag kind="Sample data" />
      <p className="min-w-0 flex-1 basis-64" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{children}</p>
      {action && <div className="flex flex-wrap gap-x-5 gap-y-1">{action}</div>}
    </div>
  );
}
