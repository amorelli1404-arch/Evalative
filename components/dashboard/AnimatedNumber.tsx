"use client";

/**
 * components/dashboard/AnimatedNumber.tsx
 *
 * A figure that counts from its old value to its new one when it changes, so
 * a recalculation is visible rather than an instant swap. It first appears
 * at its real value: counting up from zero would show figures that were never true. People who ask their system for reduced motion get the
 * final number immediately.
 */

import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import { COUNT_UP_MS, countAt, prefersReducedMotion } from "../../lib/motion";

// The count starts before first paint in the browser; the server just renders the final value.
const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** Counts in the element the ref is given to, which React has rendered with the final value. */
export function useCountUp(value: number, format: (value: number) => string): RefObject<HTMLSpanElement | null> {
  const elementRef = useRef<HTMLSpanElement>(null);
  const shownRef = useRef(value);
  const formatRef = useRef(format);
  formatRef.current = format;

  useBeforePaint(() => {
    // Written straight to the page: a render for every frame would be too slow with many figures counting at once.
    const show = (next: number) => {
      shownRef.current = next;
      if (elementRef.current) elementRef.current.textContent = formatRef.current(next);
    };
    if (prefersReducedMotion() || !Number.isFinite(value)) {
      show(value);
      return undefined;
    }
    const from = shownRef.current;
    if (from === value) return undefined;
    let frame = 0;
    let startedAt: number | null = null;
    const tick = (now: number) => {
      if (startedAt === null) startedAt = now;
      const next = countAt(from, value, (now - startedAt) / COUNT_UP_MS);
      show(next);
      if (next !== value) frame = window.requestAnimationFrame(tick);
    };
    show(from);
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [value]);

  return elementRef;
}

/**
 * Renders `format(value)`, counting between values. Screen readers and print
 * (see `.ws-count-final` in globals.css) always get the final value.
 */
export default function AnimatedNumber({ value, format }: { value: number; format: (value: number) => string }) {
  const live = useCountUp(value, format);
  return (
    <>
      <span ref={live} aria-hidden="true" className="ws-count-live">{format(value)}</span>
      <span className="sr-only ws-count-final">{format(value)}</span>
    </>
  );
}
