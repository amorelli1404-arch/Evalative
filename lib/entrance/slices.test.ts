import { describe, expect, test } from "vitest";
import { NOISE_SIZE, noisePixels } from "./noise";
import { buildPlants, plantParts, seeded } from "./plants";
import { REST, gather, inSlices, type Slices } from "./slices";
import { buildSolid, solidParts } from "./solid";

/** A clock that moves on by itself, `step` at every look. */
const ticking = (step: number) => { let now = 0; return () => { now += step; return now; }; };

function finished<Result>(slices: Slices<Result>): { result: Result; count: number } {
  for (let count = 0; ; count++) {
    const { done, value } = slices.next();
    if (done) return { result: value as Result, count };
  }
}

describe("work in slices", () => {
  function* counting(count: number, log: number[]): Slices {
    for (let i = 0; i < count; i++) {
      log.push(i);
      yield;
    }
  }

  test("stops when its time is up, and carries on where it was", () => {
    const log: number[] = [];
    const work = inSlices(counting(5, log), ticking(1));
    expect(work.run(2)).toBe(false);
    expect(log).toEqual([0, 1]);
    expect(work.run(100)).toBe(true);
    expect(log).toEqual([0, 1, 2, 3, 4]);
    expect(work.run(100)).toBe(true);
    expect(log).toHaveLength(5);
  });

  test("always gets something done, however little time there is", () => {
    const log: number[] = [];
    const work = inSlices(counting(2, log), ticking(50));
    work.run(0);
    expect(log).toEqual([0]);
  });

  test("gives the rest of the frame back when there is nothing to do but wait", () => {
    let looks = 0;
    const work = inSlices((function* (): Slices { while (looks < 3) { looks += 1; yield REST; } })(), () => 0);
    expect([work.run(100), looks]).toEqual([false, 1]);
    expect([work.run(100), work.run(100), work.run(100)]).toEqual([false, false, true]);
  });

  test("lets an error through to whoever runs it", () => {
    const work = inSlices((function* (): Slices { yield; throw new Error("refused"); })(), () => 0);
    expect(() => work.run(100)).toThrow("refused");
  });
});

describe("the house in slices", () => {
  test.each([["the house", solidParts, buildSolid], ["the garden", plantParts, buildPlants]] as const)("%s comes out the same, in many pieces", (_, parts, whole) => {
    const { result, count } = finished(gather(parts()));
    expect(result).toEqual(new Float32Array(whole()));
    expect(count).toBeGreaterThan(8);
  });

  test("the noise fills its range, a few rows at a time", () => {
    const { result, count } = finished(noisePixels(seeded(1)));
    expect(result).toHaveLength(NOISE_SIZE * NOISE_SIZE * 4);
    const [low, high] = [result.reduce((a, b) => Math.min(a, b)), result.reduce((a, b) => Math.max(a, b))];
    expect(low).toBeLessThan(60);
    expect(high).toBeGreaterThan(195);
    expect(count).toBeGreaterThan(20);
  });
});
