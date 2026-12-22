/**
 * lib/motion.ts
 *
 * The arithmetic behind the workspace's animated figures, kept apart from
 * React so it can be tested: an easing curve and the value shown at a given
 * point of a count from one number to another.
 */

/** Fast start, gentle landing. Input and output are both clamped to 0..1. */
export function easeOutCubic(progress: number): number {
  const t = Math.min(1, Math.max(0, progress));
  return 1 - (1 - t) ** 3;
}

/**
 * The number to display `progress` (0..1) of the way through a count from
 * `from` to `to`. Whole-number targets show whole numbers on the way, so a
 * currency figure never flickers through fractions; the last frame is
 * exactly `to`.
 */
export function countAt(from: number, to: number, progress: number): number {
  if (!Number.isFinite(from) || !Number.isFinite(to)) return to;
  if (progress >= 1) return to;
  const value = from + (to - from) * easeOutCubic(progress);
  return Number.isInteger(to) ? Math.round(value) : Math.round(value * 10) / 10;
}

/**
 * How long each kind of change takes. This is the one table of timings:
 * everything below is a name for one of these, and app/globals.css mirrors
 * them (the motion test fails if the two drift apart).
 */
export const INTERACTION_MS = {
  press: 100,
  hover: 140,
  dropdown: 160,
  /** A tab, or the marker of the open item, moving to its new place. */
  tab: 180,
  dialog: 200,
  sidebar: 220,
  /** A card, a view or a panel arriving. */
  card: 300,
  number: 300,
  chart: 350,
  /** A chart drawn for the first time. */
  chartIntro: 450,
} as const;

/** Interface feedback by speed. Mirrored as --ws-fast / --ws-base / --ws-slow. */
export const DURATION_MS = { fast: INTERACTION_MS.hover, base: INTERACTION_MS.tab, slow: INTERACTION_MS.sidebar } as const;
export type MotionSpeed = keyof typeof DURATION_MS;

/** `editorial` (ease out) for things that arrive, `layout` (ease in and out) for things that change size or place, `standard` for color and opacity. */
export const EASING = { editorial: "cubic-bezier(0.16, 1, 0.3, 1)", layout: "cubic-bezier(0.4, 0, 0.2, 1)", standard: "ease" } as const;

/** One-shot data animations. Mirrored as --ws-chart / --ws-draw / --ws-settle. */
export const COUNT_UP_MS = INTERACTION_MS.number;
export const CHART_MS = INTERACTION_MS.chart;
export const DRAW_MS = INTERACTION_MS.chartIntro;
export const SETTLE_MS = INTERACTION_MS.card;

/** Anything that travels to a new place: a view, the next home, a panel. Mirrored as --ws-slide. */
export const SLIDE_MS = INTERACTION_MS.card;

/** Cards arrive one after another, this far apart and never by more than ENTRANCE_RISE_PX. Mirrored as --ws-step. */
export const STAGGER_STEP_MS = 40;
export const ENTRANCE_RISE_PX = 8;
/** From the first card starting to the last one settled. */
export const ENTRANCE_TOTAL_MS = 500;

/** "opacity 150ms ease, transform 150ms ease" -- a CSS transition value for the given properties. */
export function transitionFor(properties: string[], speed: MotionSpeed = "base", easing: string = EASING.standard): string {
  return properties.map((property) => `${property} ${DURATION_MS[speed]}ms ${easing}`).join(", ");
}

/**
 * Delay for the `index`-th item of a staggered entrance, capped so a long
 * list never keeps its last rows waiting longer than `maxMs`.
 */
export function staggerDelayMs(index: number, stepMs: number, maxMs: number = DURATION_MS.base): number {
  if (!Number.isFinite(index) || !Number.isFinite(stepMs)) return 0;
  return Math.min(Math.max(0, maxMs), Math.max(0, index * stepMs));
}

/** The `behavior` for a scripted scroll: CSS cannot override an explicit "smooth" passed from JS. */
export function scrollBehaviorFor(isReducedMotion: boolean): "auto" | "smooth" {
  return isReducedMotion ? "auto" : "smooth";
}

/** Whether the reader has asked their system for reduced motion. False where there is no window. */
export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
