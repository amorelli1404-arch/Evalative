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
  const transitionDelayStyle: CSSProperties = { transitionDelay: isRevealed ? `${delayMs}ms` : "0ms" };

  // `variant="clip"`'s hidden resting state is `clip-path: inset(0 0 100% 0)`
  // (app/globals.css .reveal--clip), which clips the box to zero visible
  // area. Chromium's IntersectionObserver computes intersection against the
  // post-clip-path visible region, so a target that is 100%-clipped by its
  // own clip-path reports isIntersecting: false forever -- a structural
  // deadlock if the observer watches that same clipped element. Observe an
  // un-clipped outer wrapper instead, and apply the reveal--clip classes to
  // an inner child that carries no observer ref of its own.
  if (variant === "clip") {
    const innerClasses = ["reveal", "reveal--clip", isRevealed ? "reveal--visible" : ""].filter(Boolean).join(" ");
    return (
      <Tag ref={ref as Ref<HTMLElement>} className={className} style={style}>
        <div className={innerClasses} style={transitionDelayStyle}>
          {children}
        </div>
      </Tag>
    );
  }

  const classes = ["reveal", `reveal--${variant}`, isRevealed ? "reveal--visible" : "", className].filter(Boolean).join(" ");

  return (
    <Tag ref={ref as Ref<HTMLElement>} className={classes} style={{ ...style, ...transitionDelayStyle }}>
      {children}
    </Tag>
  );
}
