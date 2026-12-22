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
 * Interface feedback (hover, press, open, enter) stays inside this band.
 * app/globals.css mirrors these as --ws-fast / --ws-base / --ws-slow; the
 * motion test fails if the two drift apart.
 */
export const DURATION_MS = { fast: 150, base: 200, slow: 250 } as const;
export type MotionSpeed = keyof typeof DURATION_MS;

/** `editorial` for things that move, `standard` for color and opacity. */
export const EASING = { editorial: "cubic-bezier(0.16, 1, 0.3, 1)", standard: "ease" } as const;

/**
 * One-shot data animations that are allowed to run longer than interface
 * feedback: a figure counting to its value, a chart line drawing in and the
 * first screen settling into place. Mirrored as --ws-draw / --ws-settle.
 */
export const COUNT_UP_MS = 400;
export const DRAW_MS = 600;
export const SETTLE_MS = 500;

/** Anything that travels to a new place: a view, the next home, a panel. Mirrored as --ws-slide. */
export const SLIDE_MS = 320;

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
