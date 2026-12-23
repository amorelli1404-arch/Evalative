"use client";

import { useEffect, type RefObject } from "react";
import { measureScenes } from "../page/pricing/accordion";

/**
 * A part that gets longer or shorter while somebody reads it (a sample answer,
 * a page of the dashboard): the scroll scenes below it, the 3D film first, are
 * measured again. Else they would play before they are in view.
 *
 * `after`: how long the part itself still moves, in ms.
 */
export function useMeasuredAgain(ref: RefObject<HTMLElement>, after = 0) {
  useEffect(() => {
    const part = ref.current;
    if (!part || !("ResizeObserver" in window)) return;
    let height = 0;
    let timer = 0;
    const watch = new ResizeObserver(([entry]) => {
      const now = Math.round(entry.contentRect.height);
      if (now === height) return;
      if (height) {
        window.clearTimeout(timer);
        timer = window.setTimeout(measureScenes, after);
      }
      height = now;
    });
    watch.observe(part);
    return () => {
      window.clearTimeout(timer);
      watch.disconnect();
    };
  }, [ref, after]);
}
