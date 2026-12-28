"use client";

/**
 * components/dashboard/Term.tsx
 *
 * A piece of jargon with its plain explanation one hover, focus or tap
 * away. In running text the word itself is the button, with a dotted
 * underline (Term). Beside an input it is a small question mark (TermHelp), so
 * the input keeps its plain name and a press on that name still goes to the
 * box. The explanation is a tooltip the button is described by, so a screen
 * reader reads it with the button. It closes on Escape, which then closes
 * nothing else, on blur and on a tap elsewhere, and is placed by
 * lib/tooltipPlacement.ts so it stays on screen at phone widths. The wording
 * comes from lib/glossary.ts.
 */

import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type ReactNode } from "react";
import { glossaryEntry, type GlossaryTerm } from "../../lib/glossary";
import { TOOLTIP_GAP, placeTooltip, tooltipWidth, type TooltipPlacement, type TooltipViewport } from "../../lib/tooltipPlacement";
import type { FieldTerm } from "../../lib/fieldTerms";
import styles from "./term.module.css";
import { COLORS, SHADOW, TYPE } from "./theme";

/** The word keeps the look of the text it sits in; only the underline marks it. */
const TRIGGER_STYLE: CSSProperties = {
  font: "inherit",
  color: "inherit",
  letterSpacing: "inherit",
  textTransform: "inherit",
  textAlign: "inherit",
  padding: 0,
  background: "none",
  border: "none",
  cursor: "help",
  textDecorationLine: "underline",
  textDecorationStyle: "dotted",
  textDecorationThickness: "1px",
  textUnderlineOffset: "3px",
};

/** The tooltip resets what it would otherwise inherit from an uppercase label or a figure. */
const BUBBLE_STYLE: CSSProperties = {
  ...TYPE.caption,
  display: "block",
  padding: "10px 12px",
  fontWeight: 400,
  fontStyle: "normal",
  letterSpacing: "normal",
  textTransform: "none",
  textAlign: "left",
  whiteSpace: "normal",
  color: COLORS.ink,
  backgroundColor: COLORS.raised,
  border: `1px solid ${COLORS.lineStrong}`,
  boxShadow: SHADOW.popover,
};

/** The window, and what the workspace's bars cover of it. Neither bar is there on every page and at every width. */
function readViewport(): TooltipViewport {
  const height = window.innerHeight;
  const top = document.querySelector(".ws-bar")?.getBoundingClientRect();
  const bottom = document.querySelector(".ws-bottom-bar")?.getBoundingClientRect();
  return {
    width: document.documentElement.clientWidth,
    height,
    topBar: Math.max(0, top?.bottom ?? 0),
    bottomBar: bottom && bottom.height > 0 ? Math.max(0, height - bottom.top) : 0,
  };
}

/** Whether the tooltip is open and where, and what opens and closes it. */
function useTooltip() {
  const [placement, setPlacement] = useState<TooltipPlacement | null>(null);
  const wrapperRef = useRef<HTMLSpanElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const bubbleRef = useRef<HTMLSpanElement>(null);
  const isOpen = placement !== null;

  const open = () => {
    const button = buttonRef.current;
    const bubble = bubbleRef.current;
    if (!button || !bubble) return;
    const viewport = readViewport();
    // The hidden tooltip is laid out at the width it will have, so its height is already the real one.
    bubble.style.width = `${tooltipWidth(viewport.width)}px`;
    const rect = button.getBoundingClientRect();
    setPlacement(placeTooltip({ left: rect.left, top: rect.top, width: rect.width, height: rect.height }, bubble.offsetHeight, viewport));
  };
  const close = () => setPlacement(null);
  const openRef = useRef(open);
  openRef.current = open;

  // While open: Escape, a press anywhere else or a resize closes it. A scroll moves it with its term,
  // because focusing a term below the fold scrolls the page as part of the same step.
  useEffect(() => {
    if (!isOpen) return undefined;
    // Heard before anything else on the page: this Escape is for the tooltip, not for what it lies over.
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      setPlacement(null);
    };
    const closeOnOutsidePress = (event: PointerEvent) => {
      if (event.target instanceof Node && !wrapperRef.current?.contains(event.target)) setPlacement(null);
    };
    const closeNow = () => setPlacement(null);
    const follow = () => openRef.current();
    window.addEventListener("keydown", closeOnEscape, true);
    document.addEventListener("pointerdown", closeOnOutsidePress);
    window.addEventListener("scroll", follow, true);
    window.addEventListener("resize", closeNow);
    return () => {
      window.removeEventListener("keydown", closeOnEscape, true);
      document.removeEventListener("pointerdown", closeOnOutsidePress);
      window.removeEventListener("scroll", follow, true);
      window.removeEventListener("resize", closeNow);
    };
  }, [isOpen]);

  return { placement, isOpen, open, close, wrapperRef, buttonRef, bubbleRef };
}

/** The gap between button and tooltip is padding on the tooltip's shell, so the pointer can cross it without leaving. */
function shellStyle(placement: TooltipPlacement | null): CSSProperties {
  const isAbove = placement?.side === "above";
  return {
    position: "fixed",
    zIndex: 60,
    left: placement?.left ?? 0,
    top: placement ? (isAbove ? placement.top : placement.top - TOOLTIP_GAP) : 0,
    paddingTop: isAbove ? 0 : TOOLTIP_GAP,
    paddingBottom: isAbove ? TOOLTIP_GAP : 0,
    visibility: placement ? "visible" : "hidden",
    pointerEvents: placement ? "auto" : "none",
  };
}

interface ExplainedProps {
  term: GlossaryTerm;
  /** Says the word above its explanation, where the button does not show it. */
  hasTitle?: boolean;
  wrapperClassName: string;
  button: Pick<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "style" | "aria-label">;
  children: ReactNode;
}

function Explained({ term, hasTitle = false, wrapperClassName, button, children }: ExplainedProps) {
  const { label, definition, example } = glossaryEntry(term);
  const tooltipId = useId();
  const { placement, isOpen, open, close, wrapperRef, buttonRef, bubbleRef } = useTooltip();
  // Whether a press keeps the tooltip open, and not only the pointer resting on the mark or the focus.
  const isPinnedRef = useRef(false);
  useEffect(() => {
    if (!isOpen) isPinnedRef.current = false;
  }, [isOpen]);

  // The first press always leaves it open (hover and focus may have opened it already); the next one closes it.
  const handleClick = () => {
    if (isOpen && isPinnedRef.current) {
      close();
      return;
    }
    isPinnedRef.current = true;
    open();
  };

  return (
    <span ref={wrapperRef} className={wrapperClassName} onMouseEnter={open} onMouseLeave={close}>
      <button
        {...button}
        ref={buttonRef}
        type="button"
        aria-describedby={tooltipId}
        onClick={handleClick}
        onFocus={open}
        onBlur={close}
      >
        {children}
      </button>
      <span className="ws-term-shell no-print" style={shellStyle(placement)}>
        <span ref={bubbleRef} id={tooltipId} role="tooltip" className={isOpen ? "ws-term-bubble ws-fade" : "ws-term-bubble"} style={{ ...BUBBLE_STYLE, width: placement?.width }}>
          {hasTitle && <strong className="mb-0.5 block" style={{ fontWeight: 600 }}>{label}</strong>}
          {definition}
          {example && <span className="mt-1.5 block" style={{ color: COLORS.inkMuted }}>Example: {example}</span>}
        </span>
      </span>
    </span>
  );
}

interface TermProps {
  term: GlossaryTerm;
  /** The words shown, when the sentence calls the term something else. Defaults to the glossary label. */
  children?: ReactNode;
}

/** A word in running text that explains itself. */
export default function Term({ term, children }: TermProps) {
  return (
    <Explained term={term} wrapperClassName="ws-term" button={{ className: "ws-term-trigger", style: TRIGGER_STYLE }}>
      {children ?? glossaryEntry(term).label}
    </Explained>
  );
}

/** The question mark beside an input's name. Never inside its <label>: a press there belongs to the box. */
export function TermHelp({ term, question }: FieldTerm) {
  return (
    <Explained term={term} hasTitle wrapperClassName="no-print inline-flex" button={{ className: styles.mark, "aria-label": question }}>
      <span aria-hidden="true" className={styles.glyph}>?</span>
    </Explained>
  );
}
