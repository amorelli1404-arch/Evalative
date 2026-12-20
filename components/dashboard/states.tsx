"use client";

/**
 * components/dashboard/states.tsx
 *
 * The two shared in-between states of a data-backed section: waiting for
 * the data, and failing to get it. Loading shows quiet placeholder bars in
 * roughly the shape of what is coming and announces itself to screen
 * readers; an error says what failed and, when the section can ask again,
 * offers to.
 *
 * It also holds the marks that say what KIND of figure the reader is
 * looking at -- sourced, modelled, their own assumption, or demonstration
 * data -- so a demo figure is labelled the same way wherever it appears and
 * is never attributed to a real provider.
 */

import type { ReactNode } from "react";
import { formatSourceLine } from "../../lib/sourceMeta";
import { COLORS, FONT_FAMILY, RADIUS, TYPE } from "./theme";

/** Placeholder bar widths, as a repeating pattern so blocks do not look like a solid slab. */
const BAR_WIDTHS = ["72%", "94%", "58%", "86%", "66%"];
const STAGGER_MS = 110;

interface LoadingStateProps {
  /** What is loading, e.g. "Loading market data". Shown and announced. */
  label: string;
  /** Number of placeholder bars. */
  lines?: number;
}

export function LoadingState({ label, lines = 4 }: LoadingStateProps) {
  return (
    <div role="status" aria-live="polite" className="max-w-2xl">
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
    <div className="max-w-xl pl-4 py-1" style={{ borderLeft: `2px solid ${COLORS.lineStrong}` }}>
      <p style={{ ...TYPE.subTitle, color: COLORS.ink }}>{title}</p>
      <p className="mt-1.5" style={{ ...TYPE.body, color: COLORS.inkMuted }}>{children}</p>
      {action && <div className="mt-3">{action}</div>}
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
    <div className="max-w-xl pl-4 py-1" style={{ borderLeft: `2px solid ${COLORS.slate}` }}>
      <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
        <span className="px-1.5 py-0.5" style={{ ...TYPE.eyebrow, lineHeight: 1.4, color: COLORS.slate, border: `1px solid ${COLORS.slate}` }}>Not available</span>
        <span style={{ ...TYPE.body, fontWeight: 500, color: COLORS.ink }}>{what}</span>
      </p>
      <p className="mt-1.5" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{children}</p>
    </div>
  );
}

interface ErrorStateProps {
  /** What could not be loaded, as a full sentence. */
  message: string;
  /** Asks for the data again. Leave out when the section has no way to. */
  onRetry?: () => void;
}

export function ErrorState({ message, onRetry }: ErrorStateProps) {
  return (
    <div role="alert" className="max-w-2xl pl-4 py-1" style={{ borderLeft: `2px solid ${COLORS.clay}` }}>
      <p className="text-sm leading-relaxed" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>{message}</p>
      <p className="mt-1 text-xs" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
        Nothing is shown in its place rather than a guess.
      </p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="ws-link no-print mt-3 text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
          Try again
        </button>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------------
 * Provenance: what kind of figure this is, and where it came from.
 * ------------------------------------------------------------------ */

/** The four kinds of figure the workspace shows. The words are the label; colour only supports them. */
export type DataTagKind = "Sourced" | "Modelled" | "Your assumption" | "Demo data";

export const DATA_TAG_COLOR: Record<DataTagKind, string> = {
  Sourced: COLORS.moss,
  Modelled: COLORS.slate,
  "Your assumption": COLORS.accent,
  "Demo data": COLORS.ochre,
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
      className={`inline-block whitespace-nowrap px-1.5 py-0.5 ${className}`}
      style={{ ...TYPE.eyebrow, lineHeight: 1.4, color, border: `1px solid ${color}` }}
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
 * "Source: RentCast · as of Jun 12, 2026. Limitation." For demo data it
 * reads "Demo data · not from RentCast" behind a Demo data tag instead.
 * The wording comes from lib/sourceMeta so every note reads the same way.
 */
export function SourceLine({ source, asOf = null, limitation = null, isDemo = false, className = "" }: SourceLineProps) {
  const line = formatSourceLine({ source: source.trim(), asOf: isDemo ? null : asOf, limitation, isDemo });
  const note = limitation ? limitation.trim() : "";
  // The tag already says "Demo data"; the sentence after it does not repeat it.
  const text = isDemo ? line.replace(/^Demo data( · )?/, "") : line;
  const sentence = [text, note].filter((part) => part !== "").map((part) => (/[.!?]$/.test(part) ? part : `${part}.`)).join(" ");
  return (
    <p className={`flex flex-wrap items-baseline gap-x-2 gap-y-1 ${className}`} style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
      {isDemo && <DataTag kind="Demo data" />}
      {sentence !== "" && <span>{sentence.charAt(0).toUpperCase() + sentence.slice(1)}</span>}
    </p>
  );
}

export const DEMO_NOTICE_TEXT = "These figures are illustrative; connecting a property replaces them with its own data.";

interface DemoNoticeProps {
  /** One calm sentence. Defaults to DEMO_NOTICE_TEXT. */
  children?: ReactNode;
  className?: string;
}

/** The banner above anything running on demonstration data: an ochre rule, the tag and one sentence. */
export function DemoNotice({ children = DEMO_NOTICE_TEXT, className = "" }: DemoNoticeProps) {
  return (
    <div role="note" className={`max-w-2xl flex flex-wrap items-baseline gap-x-3 gap-y-1 pl-4 py-1 ${className}`} style={{ borderLeft: `2px solid ${COLORS.ochre}` }}>
      <DataTag kind="Demo data" />
      <p className="text-sm leading-relaxed" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{children}</p>
    </div>
  );
}
