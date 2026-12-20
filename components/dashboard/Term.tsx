"use client";

/**
 * components/dashboard/Term.tsx
 *
 * A piece of jargon with its plain explanation one hover, focus or tap
 * away. The word is a button with a dotted underline; the explanation is a
 * tooltip the button is described by, so a screen reader reads it with the
 * word. It closes on Escape, on blur, on a tap elsewhere and when the page
 * scrolls, and is placed by lib/tooltipPlacement.ts so it stays on screen at
 * phone widths. The wording comes from lib/glossary.ts.
 */

import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { glossaryEntry, type GlossaryTerm } from "../../lib/glossary";
import { TOOLTIP_GAP, placeTooltip, tooltipWidth, type TooltipPlacement } from "../../lib/tooltipPlacement";
import { COLORS, SHADOW, TYPE } from "./theme";

interface TermProps {
  term: GlossaryTerm;
  /** The words shown, when the sentence calls the term something else. Defaults to the glossary label. */
  children?: ReactNode;
}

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

export default function Term({ term, children }: TermProps) {
  const { label, definition } = glossaryEntry(term);
  const tooltipId = useId();
  const [placement, setPlacement] = useState<TooltipPlacement | null>(null);
  const wrapperRef = useRef<HTMLSpanElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const bubbleRef = useRef<HTMLSpanElement>(null);
  // Whether the tooltip was already open when the press that leads to a click began.
  const wasOpenAtPressRef = useRef(false);
  const isOpen = placement !== null;

  const open = () => {
    const button = buttonRef.current;
    const bubble = bubbleRef.current;
    if (!button || !bubble) return;
    const viewport = { width: document.documentElement.clientWidth, height: window.innerHeight };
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
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPlacement(null);
    };
    const closeOnOutsidePress = (event: PointerEvent) => {
      if (event.target instanceof Node && !wrapperRef.current?.contains(event.target)) setPlacement(null);
    };
    const closeNow = () => setPlacement(null);
    const follow = () => openRef.current();
    document.addEventListener("keydown", closeOnEscape);
    document.addEventListener("pointerdown", closeOnOutsidePress);
    window.addEventListener("scroll", follow, true);
    window.addEventListener("resize", closeNow);
    return () => {
      document.removeEventListener("keydown", closeOnEscape);
      document.removeEventListener("pointerdown", closeOnOutsidePress);
      window.removeEventListener("scroll", follow, true);
      window.removeEventListener("resize", closeNow);
    };
  }, [isOpen]);

  // A tap opens it (hover and focus may already have); a second tap or click closes it.
  const handleClick = () => {
    if (wasOpenAtPressRef.current) close();
    else open();
    wasOpenAtPressRef.current = false;
  };

  // The gap between word and tooltip is padding on the tooltip's shell, so the pointer can cross it without leaving.
  const shellStyle: CSSProperties = {
    position: "fixed",
    zIndex: 60,
    left: placement?.left ?? 0,
    top: placement ? (placement.side === "below" ? placement.top - TOOLTIP_GAP : placement.top) : 0,
    paddingTop: placement?.side === "above" ? 0 : TOOLTIP_GAP,
    paddingBottom: placement?.side === "above" ? TOOLTIP_GAP : 0,
    visibility: isOpen ? "visible" : "hidden",
    pointerEvents: isOpen ? "auto" : "none",
  };

  return (
    <span ref={wrapperRef} className="ws-term" onMouseEnter={open} onMouseLeave={close}>
      <button
        ref={buttonRef}
        type="button"
        aria-describedby={tooltipId}
        className="ws-term-trigger"
        style={TRIGGER_STYLE}
        onPointerDown={() => { wasOpenAtPressRef.current = isOpen; }}
        onClick={handleClick}
        onFocus={open}
        onBlur={close}
      >
        {children ?? label}
      </button>
      <span className="ws-term-shell no-print" style={shellStyle}>
        <span ref={bubbleRef} id={tooltipId} role="tooltip" className={isOpen ? "ws-term-bubble ws-fade" : "ws-term-bubble"} style={{ ...BUBBLE_STYLE, width: placement?.width }}>
          {definition}
        </span>
      </span>
    </span>
  );
}
