/**
 * lib/entrance/slices.ts
 *
 * Long work done a little at a time between frames, so the page never stops
 * answering while the entrance's house is made.
 */

/** Yielded to stop for this frame: there is nothing to do but wait. */
export const REST = "rest";
/** Work that pauses wherever it can be left and picked up again. */
export type Slices<Result = void> = Generator<typeof REST | void, Result>;

export interface Work {
  /** Works until about `budgetMs` have gone by, and always by at least one slice. True once all is done. */
  run: (budgetMs: number) => boolean;
}

export function inSlices(slices: Slices, clock: () => number = () => performance.now()): Work {
  let isDone = false;
  return {
    run: (budgetMs) => {
      const until = clock() + budgetMs;
      while (!isDone) {
        const { done, value } = slices.next();
        isDone = done === true;
        if (value === REST || clock() >= until) break;
      }
      return isDone;
    },
  };
}

/** Every part, one slice each. */
export function* gather(parts: Iterable<number[]>): Slices<Float32Array> {
  const pieces: number[][] = [];
  for (const part of parts) {
    pieces.push(part);
    yield;
  }
  const all = new Float32Array(pieces.reduce((sum, { length }) => sum + length, 0));
  let offset = 0;
  for (const piece of pieces) {
    all.set(piece, offset);
    offset += piece.length;
  }
  return all;
}
