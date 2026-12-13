"use client";

import type { CSSProperties, ElementType, ReactNode, Ref } from "react";
import { useScrollReveal } from "./useScrollReveal";

interface RevealProps {
  children: ReactNode;
  delayMs?: number;
  variant?: "rise" | "clip" | "fade";
  className?: string;
  style?: CSSProperties;
  /** Render as a different element -- e.g. "li" inside an existing <ul>/<ol>. */
  as?: ElementType;
}

/**
 * components/marketing/Reveal.tsx
 *
 * Shared scroll-triggered entrance wrapper for marketing copy, cards, and
 * section headings. Pass `delayMs` to stagger a sequence of these
 * (headline, then subhead, then CTA, ...) instead of every element on a
 * section appearing at once. Built on useScrollReveal, which already
 * no-ops under prefers-reduced-motion, so the reduced-motion case renders
 * children in their final, visible state with no transition attempted.
 */
export default function Reveal({ children, delayMs = 0, variant = "rise", className = "", style, as = "div" }: RevealProps) {
  const { ref, isRevealed } = useScrollReveal<HTMLElement>();
  const Tag = as;

  const classes = ["reveal", `reveal--${variant}`, isRevealed ? "reveal--visible" : "", className].filter(Boolean).join(" ");

  return (
    <Tag ref={ref as Ref<HTMLElement>} className={classes} style={{ ...style, transitionDelay: isRevealed ? `${delayMs}ms` : "0ms" }}>
      {children}
    </Tag>
  );
}
