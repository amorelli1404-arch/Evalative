"use client";

import type { CSSProperties, ElementType, Ref } from "react";
import { useScrollReveal } from "./useScrollReveal";

interface WordRevealProps {
  text: string;
  as?: ElementType;
  className?: string;
  style?: CSSProperties;
  /** Delay (ms) before the first word starts; later words stagger from here. */
  baseDelayMs?: number;
  /** Gap (ms) between each word's start. */
  staggerMs?: number;
}

/**
 * components/marketing/WordReveal.tsx
 *
 * Headline-only reveal: splits `text` into words and brings each in with
 * an incremental delay, so the line flows in word-by-word instead of
 * appearing as one block (see Reveal.tsx for section-level reveals).
 * Built on the same useScrollReveal hook, so it no-ops under
 * prefers-reduced-motion exactly like Reveal does. Words are joined by
 * ordinary space text nodes (not inside the animated span) so the line
 * still wraps naturally and the rendered text is character-for-character
 * the `text` prop.
 */
export default function WordReveal({ text, as = "span", className = "", style, baseDelayMs = 0, staggerMs = 50 }: WordRevealProps) {
  const { ref, isRevealed } = useScrollReveal<HTMLElement>();
  const Tag = as;
  const words = text.split(" ");

  return (
    <Tag ref={ref as Ref<HTMLElement>} className={className} style={style}>
      {words.map((word, i) => (
        <span key={`${i}-${word}`}>
          <span
            className={`word-reveal__word${isRevealed ? " word-reveal__word--visible" : ""}`}
            style={{ transitionDelay: isRevealed ? `${baseDelayMs + i * staggerMs}ms` : "0ms" }}
          >
            {word}
          </span>
          {i < words.length - 1 ? " " : ""}
        </span>
      ))}
    </Tag>
  );
}
