"use client";

/**
 * components/dashboard/charts/useGlidingLines.ts
 *
 * The lines of a chart on their way from one set of figures to the next. The
 * first set is simply there; every later one is reached from wherever the
 * lines stand at that moment, so moving a control never empties the plot.
 * People who ask their system for less motion get the new lines at once.
 */

import { animate } from "framer-motion";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { linesBetween, linesSignature, startingLines, type PlotLine } from "../../../lib/chartPlot";
import { CHART_MS, prefersReducedMotion } from "../../../lib/motion";
import { EASE_EDITORIAL, seconds } from "../motion";

// The move starts before the new figures are painted; the server draws no plot at all.
const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;

export function useGlidingLines(target: PlotLine[]): PlotLine[] {
  const [shown, setShown] = useState(target);
  const shownRef = useRef(target);
  const targetRef = useRef(target);
  targetRef.current = target;
  const signature = linesSignature(target);

  useBeforePaint(() => {
    const to = targetRef.current;
    const show = (lines: PlotLine[]) => {
      shownRef.current = lines;
      setShown(lines);
    };
    if (linesSignature(shownRef.current) === signature) return undefined;
    if (prefersReducedMotion()) {
      show(to);
      return undefined;
    }
    const from = startingLines(shownRef.current, to);
    show(from);
    const move = animate(0, 1, { duration: seconds(CHART_MS), ease: EASE_EDITORIAL, onUpdate: (progress) => show(linesBetween(from, to, progress)) });
    return () => move.stop();
  }, [signature]);

  // For the one render between new figures and the effect above: the old lines, on the new points.
  return startingLines(shown, target);
}
