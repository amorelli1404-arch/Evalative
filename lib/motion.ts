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
