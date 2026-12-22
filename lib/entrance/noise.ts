/**
 * lib/entrance/noise.ts
 *
 * Soft noise for the entrance's materials: four unrelated clouds, one to a
 * color channel, that repeat without a seam. The same clouds on every visit.
 */

import type { Slices } from "./slices";

export const NOISE_SIZE = 256;
const CHANNELS = 4;
const OCTAVES = [8, 16, 32, 64, 128] as const;
const FALLOFF = 0.58;
const CONTRAST = 1.9;
/** Rows to a slice. */
const ROWS = 32;

/** Plain loops over one buffer: this runs a million times while the customer waits. */
export function* noisePixels(random: () => number): Slices<Uint8Array> {
  const size = NOISE_SIZE;
  const sums = new Float32Array(size * size * CHANNELS);
  const total = OCTAVES.reduce((sum, _, i) => sum + FALLOFF ** i, 0);
  for (const [octave, cells] of Array.from(OCTAVES.entries())) {
    const grid = new Float32Array(cells * cells * CHANNELS);
    for (let i = 0; i < grid.length; i++) grid[i] = random();
    const weight = FALLOFF ** octave / total;
    const step = size / cells;
    for (let y = 0; y < size; y++) {
      if (y % ROWS === 0) yield;
      const [j, v] = [Math.floor(y / step), (y % step) / step];
      const fv = v * v * (3 - 2 * v);
      const [above, below] = [j * cells, ((j + 1) % cells) * cells];
      for (let x = 0; x < size; x++) {
        const i = Math.floor(x / step);
        const u = (x % step) / step;
        const fu = u * u * (3 - 2 * u);
        const next = (i + 1) % cells;
        for (let channel = 0; channel < CHANNELS; channel++) {
          const top = grid[(above + i) * CHANNELS + channel] * (1 - fu) + grid[(above + next) * CHANNELS + channel] * fu;
          const bottom = grid[(below + i) * CHANNELS + channel] * (1 - fu) + grid[(below + next) * CHANNELS + channel] * fu;
          sums[(y * size + x) * CHANNELS + channel] += weight * (top * (1 - fv) + bottom * fv);
        }
      }
    }
  }
  yield;
  const pixels = new Uint8Array(sums.length);
  for (let i = 0; i < sums.length; i++) pixels[i] = Math.max(0, Math.min(255, ((sums[i] - 0.5) * CONTRAST + 0.5) * 255));
  return pixels;
}
