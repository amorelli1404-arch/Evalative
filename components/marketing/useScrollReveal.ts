"use client";

import { useEffect, useRef, useState } from "react";

interface ScrollRevealOptions {
  threshold?: number;
  rootMargin?: string;
}

interface ScrollRevealResult<T extends HTMLElement> {
  ref: React.RefObject<T>;
  isRevealed: boolean;
}

/**
 * components/marketing/useScrollReveal.ts
 *
 * Watches an element with IntersectionObserver and flips `isRevealed` to
 * true the first time it crosses into the viewport, so a caller can
 * transition it from a hidden resting state into place (see
 * components/marketing/Reveal.tsx). Under `prefers-reduced-motion` (or
 * when IntersectionObserver isn't available) the observer is skipped
 * entirely and the element is marked revealed immediately -- content
 * simply renders in its final state with nothing to animate.
 */
export function useScrollReveal<T extends HTMLElement>(options: ScrollRevealOptions = {}): ScrollRevealResult<T> {
  const ref = useRef<T>(null);
  const [isRevealed, setIsRevealed] = useState(false);
  const { threshold = 0.18, rootMargin = "0px 0px -8% 0px" } = options;

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReducedMotion || typeof IntersectionObserver === "undefined") {
      setIsRevealed(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry && entry.isIntersecting) {
          setIsRevealed(true);
          observer.disconnect();
        }
      },
      { threshold, rootMargin },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [threshold, rootMargin]);

  return { ref, isRevealed };
}
