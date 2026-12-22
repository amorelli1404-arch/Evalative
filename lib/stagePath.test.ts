import { describe, expect, test } from "vitest";
import { RECORDED_SHARE, buildStagePath, pointOnDial } from "./stagePath";

const BOX = { left: 0, right: 100, top: 0, bottom: 50 };
const TODAY = new Date("2026-12-01T00:00:00Z");
const PAST = [{ date: "2026-10-01", value: 100 }, { date: "2026-11-01", value: 110 }];

describe("buildStagePath", () => {
  test("gives the whole width to the years ahead when nothing is recorded", () => {
    const path = buildStagePath([], [100, 110, 120], TODAY, BOX);
    expect(path.recorded).toBeNull();
    expect(path.points.map((point) => point.x)).toEqual([0, 50, 100]);
  });

  test("one recorded value is not a line", () => {
    expect(buildStagePath(PAST.slice(0, 1), [110, 120], TODAY, BOX).recorded).toBeNull();
  });

  test("the recorded line ends exactly where the dotted one starts", () => {
    const path = buildStagePath(PAST, [115, 130], TODAY, BOX);
    expect(path.points[0].x).toBeCloseTo(100 * RECORDED_SHARE);
    expect(path.recordedFrom).toBe("2026-10-01");
    expect(path.recorded?.startsWith("M0.0")).toBe(true);
    expect(path.recorded?.endsWith(path.ahead.split(" L")[0].slice(1))).toBe(true);
  });

  test("dates after today are not drawn as recorded", () => {
    expect(buildStagePath([PAST[0], { date: "2027-01-01", value: 300 }], [110, 120], TODAY, BOX).recorded).toBeNull();
  });

  test("higher values sit higher, inside the box", () => {
    const { points } = buildStagePath([], [100, 200], TODAY, BOX);
    expect(points[1].y).toBeLessThan(points[0].y);
    points.forEach((point) => { expect(point.y).toBeGreaterThanOrEqual(0); expect(point.y).toBeLessThanOrEqual(50); });
  });
});

describe("pointOnDial", () => {
  test("runs from the left end over the top to the right end", () => {
    expect(pointOnDial(0, 10, 50, 50).x).toBeCloseTo(40);
    expect(pointOnDial(50, 10, 50, 50).y).toBeCloseTo(40);
    expect(pointOnDial(100, 10, 50, 50).x).toBeCloseTo(60);
    expect(pointOnDial(140, 10, 50, 50).x).toBeCloseTo(60);
  });
});
