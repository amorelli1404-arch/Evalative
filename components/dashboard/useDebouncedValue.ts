"use client";

/**
 * components/dashboard/useDebouncedValue.ts
 *
 * A value that follows its source only after the source has stopped
 * changing for a moment. For requests keyed on a slider: the slider and the
 * on-screen figure keep the live value, and only the request key waits, so
 * one drag is one request instead of one per step.
 */

import { useEffect, useState } from "react";

/** Long enough to cover a drag across a slider, short enough to feel immediate once it stops. */
export const DEFAULT_DEBOUNCE_MS = 250;

export function useDebouncedValue<T>(value: T, delayMs: number = DEFAULT_DEBOUNCE_MS): T {
  const [debounced, setDebounced] = useState<T>(value);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}
