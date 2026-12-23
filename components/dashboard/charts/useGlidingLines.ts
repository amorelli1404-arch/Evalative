"use client";

/**
 * components/dashboard/charts/useGlidingLines.ts
 *
 * The lines of a chart on their way from one set of figures to the next. The
 * first set is simply there; every later one is reached from wherever the
 * lines stand at that moment, so moving a control never empties the plot.
 * People who ask their system for less motion get the new lines at once.
 *
 * The steps between are written straight to the plot: a render for every frame
 * would be too slow while a control is moving.
 */

import { animate } from "framer-motion";
import { useEffect, useLayoutEffect, useRef } from "react";
import { linesBetween, linesSignature, startingLines, type PlotLine } from "../../../lib/chartPlot";
import { CHART_MS, prefersReducedMotion } from "../../../lib/motion";
import { EASE_EDITORIAL, seconds } from "../motion";

// The move starts before the new figures are painted; the server draws no plot at all.
const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** The lines to render. `draw` puts other lines of the same points into what was rendered. */
export function useGlidingLines(target: PlotLine[], draw: (lines: PlotLine[]) => void): PlotLine[] {
  const shownRef = useRef(target);
  const drawRef = useRef(draw);
  const targetRef = useRef(target);
  targetRef.current = target;
  const signature = linesSignature(target);

  // A render can take longer than a frame; what it leaves in the plot is brought up to where the lines are now.
  useBeforePaint(() => {
    drawRef.current = draw;
    draw(startingLines(shownRef.current, target));
  });

  useBeforePaint(() => {
    const to = targetRef.current;
    const show = (lines: PlotLine[]) => {
      shownRef.current = lines;
      drawRef.current(lines);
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
  return startingLines(shownRef.current, target);
}
