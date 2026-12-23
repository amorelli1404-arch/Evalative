import { useEffect, useState } from "react";
import { keysIn, typedAt } from "../../../lib/quickTour";

/**
 * components/marketing/quick-tour/useTypedFigures.ts
 *
 * The sample's figures as somebody would type them in: key by key, one field
 * after the other, in about two seconds. Under reduced motion, and the second
 * time one comes by, they are simply there.
 */

const TYPING = 2000; // ms, for all fields together

export const isStill = (): boolean => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function useTypedFigures(values: readonly number[], isTyping: boolean, onDone: () => void): readonly number[] {
  const [keys, setKeys] = useState(0);
  const all = keysIn(values);

  useEffect(() => {
    if (!isTyping) return;
    const timer = window.setInterval(() => setKeys((before) => before + 1), TYPING / all);
    return () => window.clearInterval(timer);
  }, [isTyping, all]);

  useEffect(() => {
    if (isTyping && keys >= all) onDone();
  }, [isTyping, keys, all, onDone]);

  return isTyping ? typedAt(values, keys) : values;
}
