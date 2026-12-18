"use client";

/**
 * components/dashboard/AnimatedNumber.tsx
 *
 * A figure that counts to its value when it first appears and again
 * whenever the value changes, so a recalculation is visible rather than an
 * instant swap. People who ask their system for reduced motion get the
 * final number immediately.
 */

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { countAt } from "../../lib/motion";

const DURATION_MS = 800;
// The count starts before first paint in the browser; the server just renders the final value.
const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function useCountUp(value: number): number {
  const [shown, setShown] = useState(value);
  const shownRef = useRef(0);

  useBeforePaint(() => {
    if (prefersReducedMotion() || !Number.isFinite(value)) {
      shownRef.current = value;
      setShown(value);
      return undefined;
    }
    const from = shownRef.current;
    let frame = 0;
    let startedAt: number | null = null;
    const tick = (now: number) => {
      if (startedAt === null) startedAt = now;
      const next = countAt(from, value, (now - startedAt) / DURATION_MS);
      shownRef.current = next;
      setShown(next);
      if (next !== value) frame = window.requestAnimationFrame(tick);
    };
    setShown(from);
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [value]);

  return shown;
}

/**
 * Renders `format(value)`, counting between values. Screen readers and print
 * (see `.ws-count-final` in globals.css) always get the final value.
 */
export default function AnimatedNumber({ value, format }: { value: number; format: (value: number) => string }) {
  const shown = useCountUp(value);
  return (
    <>
      <span aria-hidden="true" className="ws-count-live">{format(shown)}</span>
      <span className="sr-only ws-count-final">{format(value)}</span>
    </>
  );
}
