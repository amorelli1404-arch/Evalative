import { useEffect, useRef, type PointerEvent } from "react";

/**
 * components/marketing/quick-tour/openTour.ts
 *
 * How a control anywhere on the homepage opens the tour. The tour itself
 * (TourDialog.tsx, with real parts of the dashboard in it) is fetched on the
 * first press, or a moment before it: once a mouse rests on the control, a
 * finger lands on it or the keyboard reaches it.
 */

export const TOUR_EVENT = "evalative:tour";
const RESTS = 160; // ms, as DashboardLink.tsx

export const loadTour = () => import("./TourDialog");

/** Heard by QuickTour.tsx. `opener` is where the focus goes when the tour is closed. */
export function openTour(opener: HTMLElement): void {
  window.dispatchEvent(new CustomEvent<HTMLElement>(TOUR_EVENT, { detail: opener }));
}

function warm(): void {
  // Failing here costs nothing: the press tries again, and QuickTour.tsx answers for that.
  loadTour().catch(() => undefined);
  // The dashboard's typeface: nothing else on this page asks for it.
  const inter = getComputedStyle(document.documentElement).getPropertyValue("--font-inter");
  if (inter) document.fonts?.load(`16px ${inter}`).catch(() => undefined);
}

export function useWarmTour() {
  const timer = useRef(0);
  const cancel = () => window.clearTimeout(timer.current);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return {
    onPointerEnter: (event: PointerEvent) => {
      if (event.pointerType === "mouse") timer.current = window.setTimeout(warm, RESTS);
    },
    onPointerLeave: cancel,
    onPointerDown: warm,
    onFocus: warm,
  };
}
