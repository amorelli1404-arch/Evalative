"use client";

/**
 * components/dashboard/cards.tsx
 *
 * The surfaces and figures every section is built from: a card, a strip of
 * figures, a notice, the secondary button, and a figure that marks itself
 * when it changes. One corner, one padding and one edge for all of them.
 *
 * A card is static unless it is itself a control: only `ws-lift` surfaces
 * answer the pointer.
 */

import { useEffect, useRef, useState, type ReactNode } from "react";
import AnimatedNumber from "./AnimatedNumber";
import { DataTag, noticeFrame, type DataTagKind } from "./states";
import { COLORS, TYPE, alpha } from "./theme";

export type Tone = "neutral" | "accent" | "positive" | "warning" | "negative";

/** Text and mark color, and the soft fill behind them, for each kind of reading. */
export const TONE: Record<Tone, { fg: string; soft: string }> = {
  neutral: { fg: COLORS.ink, soft: COLORS.raised },
  accent: { fg: COLORS.accent, soft: COLORS.accentSoft },
  positive: { fg: COLORS.moss, soft: COLORS.mossSoft },
  warning: { fg: COLORS.ochre, soft: COLORS.ochreSoft },
  negative: { fg: COLORS.clay, soft: COLORS.claySoft },
};

/** Money that can go either way: green above zero, red below it, plain at zero. */
export function signTone(value: number): Tone {
  if (!Number.isFinite(value) || Math.round(value) === 0) return "neutral";
  return value > 0 ? "positive" : "negative";
}

interface CardProps {
  title?: ReactNode;
  /** One plain sentence under the title. */
  description?: ReactNode;
  /** What kind of figures the card holds. */
  tag?: DataTagKind;
  /** A control on the right of the title. */
  action?: ReactNode;
  children?: ReactNode;
  /** Names the card for screen readers through its own heading. */
  titleId?: string;
  headingLevel?: 2 | 3 | 4;
  /** Picks one card out of a row, e.g. the expected case. */
  isEmphasised?: boolean;
  className?: string;
}

/** A framed block with an optional heading row. */
export function Card({ title, description, tag, action, children, titleId, headingLevel = 3, isEmphasised = false, className = "" }: CardProps) {
  const Heading = `h${headingLevel}` as "h2" | "h3" | "h4";
  const hasHeader = title !== undefined || action !== undefined;
  return (
    <section
      aria-labelledby={title !== undefined ? titleId : undefined}
      className={`ws-panel min-w-0 p-4 md:p-5 ${className}`}
      style={isEmphasised ? { borderColor: alpha(COLORS.accent, 0.55), backgroundColor: COLORS.raised } : undefined}
    >
      {hasHeader && (
        <header className={`flex flex-wrap items-start justify-between gap-x-6 gap-y-2 ${children ? "mb-4" : ""}`}>
          <div className="min-w-0 flex-1 basis-56">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              {title !== undefined && <Heading id={titleId} style={{ ...TYPE.subTitle, color: COLORS.ink }}>{title}</Heading>}
              {tag && <DataTag kind={tag} />}
            </div>
            {description && <p className="mt-1 max-w-2xl" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{description}</p>}
          </div>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

interface StatGridProps {
  children: ReactNode;
  /** The narrowest a figure gets before the strip wraps, in pixels. */
  minWidth?: number;
  /** Four to a row on wide screens and two on narrow ones, for a set of four or eight that should stay in line. */
  isPaired?: boolean;
  /** Names the group for screen readers. */
  label?: string;
  className?: string;
}

/** Figures that belong together, in one frame with a hairline between them. Children are StatTiles. */
export function StatGrid({ children, minWidth = 168, isPaired = false, label, className = "" }: StatGridProps) {
  return (
    <dl aria-label={label} className={`ws-stats ${isPaired ? "ws-stats-paired" : ""} ${className}`} style={{ "--ws-stat-min": `${minWidth}px` } as React.CSSProperties}>
      {children}
    </dl>
  );
}

interface StatTileProps {
  label: ReactNode;
  children: ReactNode;
  /** One short line under the figure: its unit, source or comparison. */
  detail?: ReactNode;
  tone?: Tone;
  tag?: ReactNode;
  /** The figure the group is about, set larger than the rest. */
  isMain?: boolean;
}

export function StatTile({ label, children, detail, tone = "neutral", tag, isMain = false }: StatTileProps) {
  return (
    <div className="min-w-0">
      <dt className="flex flex-wrap items-center gap-x-2 gap-y-1" style={{ ...TYPE.fieldLabel, fontWeight: 500, color: COLORS.inkMuted }}>
        {label}
        {tag}
      </dt>
      <dd className="mt-1 tabular-nums" style={{ ...(isMain ? TYPE.heroFigure : TYPE.stat), color: TONE[tone].fg }}>{children}</dd>
      {detail && <dd className="mt-1" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{detail}</dd>}
    </div>
  );
}

/** Width of one character of a bold figure, in em, rounded up. */
const FIGURE_CHAR_EM = 0.62;

/** Keeps a figure on one line: set at the size around it, and smaller only when a long amount would not fit its box. */
export function FitFigure({ text, className, children }: { text: string; className?: string; children: ReactNode }) {
  return (
    <span className={className} style={{ whiteSpace: "nowrap", fontSize: `min(1em, calc(100cqi / ${(text.length * FIGURE_CHAR_EM).toFixed(2)}))` }}>
      {children}
    </span>
  );
}

/** Figures still arrive from this browser and the account just after a page opens. Those are not changes the reader made. */
const SETTLE_MS = 1500;
/** A little past the length of the highlight (--ws-flash). */
const HIGHLIGHT_MS = 1000;

/**
 * A figure that counts to its new value and lights up for a moment when it
 * changes, so a reader moving a control sees which results moved. The value
 * itself is exact from the first frame for screen readers and print.
 */
export function ChangingFigure({ value, format }: { value: number; format: (value: number) => string }) {
  const [changes, setChanges] = useState(0);
  const shown = format(value);
  const lastShown = useRef(shown);
  const isSettled = useRef(false);

  useEffect(() => {
    const timer = window.setTimeout(() => { isSettled.current = true; }, SETTLE_MS);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (lastShown.current === shown) return;
    lastShown.current = shown;
    if (isSettled.current) setChanges((count) => count + 1);
  }, [shown]);

  // Taken off again afterwards, or a figure in a closed tab would light up when the tab is next opened.
  useEffect(() => {
    if (changes === 0) return;
    const timer = window.setTimeout(() => setChanges(0), HIGHLIGHT_MS);
    return () => window.clearTimeout(timer);
  }, [changes]);

  // Two names for one animation: switching between them starts it again without replacing the figure.
  return (
    <FitFigure text={shown} className={changes === 0 ? undefined : changes % 2 === 1 ? "ws-flash-a" : "ws-flash-b"}>
      <AnimatedNumber value={value} format={format} />
    </FitFigure>
  );
}

interface NoticeProps {
  tone?: Tone;
  title?: ReactNode;
  children?: ReactNode;
  /** Buttons or links, on one row under the text. */
  actions?: ReactNode;
  /** "alert" interrupts a screen reader, "status" waits for a pause, "note" says nothing on its own. */
  role?: "alert" | "status" | "note";
  className?: string;
}

/** Something the reader should know about what they are looking at, with what they can do about it. */
export function Notice({ tone = "accent", title, children, actions, role = "note", className = "" }: NoticeProps) {
  const { fg } = TONE[tone];
  return (
    <div
      role={role}
      className={`p-4 ${className}`}
      style={noticeFrame(fg)}
    >
      {title && (
        <p className="flex items-start gap-2.5" style={{ ...TYPE.body, fontWeight: 600, lineHeight: 1.45, color: COLORS.ink }}>
          <span aria-hidden="true" className="mt-[7px] shrink-0 rounded-full" style={{ width: 8, height: 8, backgroundColor: fg }} />
          {title}
        </p>
      )}
      {children && <div className={title ? "mt-1 pl-[18px]" : ""} style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{children}</div>}
      {actions && <div className={`no-print mt-3 flex flex-wrap items-center gap-2 ${title ? "pl-[18px]" : ""}`}>{actions}</div>}
    </div>
  );
}

interface SecondaryButtonProps {
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  /** Working: it takes no second press but keeps the keyboard focus, which a disabled button would lose. */
  isBusy?: boolean;
  type?: "button" | "submit";
  size?: "sm" | "md";
  ariaLabel?: string;
  ariaExpanded?: boolean;
  className?: string;
}

/** Every action that is not the one dominant action of its group. */
export function SecondaryButton({ children, onClick, disabled = false, isBusy = false, type = "button", size = "sm", ariaLabel, ariaExpanded, className = "" }: SecondaryButtonProps) {
  return (
    <button
      type={type}
      onClick={isBusy ? undefined : onClick}
      disabled={disabled}
      aria-disabled={isBusy || undefined}
      aria-label={ariaLabel}
      aria-expanded={ariaExpanded}
      className={`ws-secondary inline-flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed ${isBusy ? "opacity-50 cursor-not-allowed" : ""} ${size === "sm" ? "px-3.5 min-h-[40px] text-sm" : "px-4 min-h-[44px] text-[16px]"} ${className}`}
    >
      {children}
    </button>
  );
}
