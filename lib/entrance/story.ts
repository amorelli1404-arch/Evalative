/**
 * lib/entrance/story.ts
 *
 * The entrance's timeline: scroll runs from 0 to STORY_LENGTH, and every
 * moving value is a track of keyframes along it. Tracks are monotone cubics
 * (Fritsch-Carlson), so nothing overshoots, every move starts and settles
 * softly, and scrolling back plays it in reverse.
 */

export const STORY_LENGTH = 10;
/** Where the real house starts to rise. The story waits here if it is not ready. */
export const HOUSE_RISES_AT = 2.5;

export type Keyframes = readonly (readonly [at: number, value: number])[];
export type Track = (at: number) => number;

/** Slopes that keep the curve between its keyframes; flat at both ends. */
function tangents(keys: Keyframes): number[] {
  const slopes = keys.slice(1).map(([at, value], i) => (value - keys[i][1]) / (at - keys[i][0]));
  return keys.map((_, i) => {
    if (i === 0 || i === keys.length - 1) return 0;
    const [before, after] = [slopes[i - 1], slopes[i]];
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  });
}

export function track(keys: Keyframes): Track {
  const m = tangents(keys);
  const last = keys.length - 1;
  return (at) => {
    if (at <= keys[0][0]) return keys[0][1];
    if (at >= keys[last][0]) return keys[last][1];
    const i = keys.findIndex(([next]) => next > at) - 1;
    const span = keys[i + 1][0] - keys[i][0];
    const t = (at - keys[i][0]) / span;
    const [t2, t3] = [t * t, t * t * t];
    return (2 * t3 - 3 * t2 + 1) * keys[i][1] + (t3 - 2 * t2 + t) * span * m[i] + (3 * t2 - 2 * t3) * keys[i + 1][1] + (t3 - t2) * span * m[i + 1];
  };
}

/** Everything the scene reads, in the scene's meters (the front door is at x = 0, facing +z). */
export const SCENE = {
  eyeX: track([[0, 0], [1.2, -1], [3.6, -13], [5, -10], [6.6, 0], [10, 0]]),
  eyeY: track([[0, 3.4], [3.6, 5.2], [5.2, 3.4], [6.8, 2], [10, 1.85]]),
  eyeZ: track([[0, 21], [1.2, 20.5], [3.6, 22], [5, 21], [6.6, 12.5], [7.8, 6.4], [8.8, 1.6], [10, -0.8]]),
  lookX: track([[0, 0], [5.2, 0], [10, 0]]),
  lookY: track([[0, 3.4], [3.6, 3.7], [5.2, 3.2], [6.8, 2], [10, 1.85]]),
  /** How far the house sits to the side of the words, as a share of half the screen. */
  aside: track([[0, 0], [1.4, 0.12], [3, 0.4], [5, 0.4], [6.4, 0]]),
  /** 0: loose strands of light. 1: the finished house. */
  build: track([[0.5, 0], [1.6, 0.3], [3.7, 1]]),
  /** Real walls, roof and garden take the place of the lines, from the ground up. */
  real: track([[HOUSE_RISES_AT, 0], [4, 1]]),
  windows: track([[2.9, 0], [4.2, 1]]),
  door: track([[6.7, 0], [8, 1]]),
  light: track([[6.7, 0.25], [8, 0.7], [9.2, 1.5], [10, 1.7]]),
} as const;

/** The dashboard itself: leaning back below the screen, then up and straight. */
export const DASHBOARD = {
  opacity: track([[8.3, 0], [8.9, 1]]),
  dropVh: track([[8.3, 66], [9.2, 26], [10, 0]]),
  tiltDeg: track([[8.3, 48], [9.2, 24], [10, 0]]),
} as const;

export interface TextMoment {
  opacity: Track;
  /** In percent of the screen's height. */
  shiftVh: Track;
}

export const TEXT: Record<"welcome" | "figures" | "door", TextMoment> = {
  welcome: { opacity: track([[0.9, 1], [1.7, 0]]), shiftVh: track([[0.4, 0], [1.8, -16]]) },
  figures: { opacity: track([[3, 0], [3.6, 1], [4.7, 1], [5.2, 0]]), shiftVh: track([[3, 7], [3.6, 0], [4.7, 0], [5.3, -10]]) },
  door: { opacity: track([[5.9, 0], [6.4, 1], [7, 1], [7.5, 0]]), shiftVh: track([[5.9, 5], [6.4, 0], [7, 0], [7.6, -6]]) },
};

/** The strands grow in by themselves on arrival, before any scrolling. Seconds in, 0 to 1 out. */
export const GROW_IN: Track = track([[0.1, 0], [0.6, 0.35], [1.2, 0.74], [2.2, 1]]);
