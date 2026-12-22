import { describe, expect, test } from "vitest";
import { ENTRANCE_SEEN_KEY, shouldPlayEntrance, type EntranceConditions } from "./gate";
import { DOOR, KIND, boardSpans, buildHouse } from "./house";
import { DASHBOARD, GROW_IN, SCENE, STORY_LENGTH, TEXT, track } from "./story";

const FIRST_VISIT: EntranceConditions = { search: "", hash: "", hasSeen: false, prefersReducedMotion: false, savesData: false };

describe("shouldPlayEntrance", () => {
  test("plays on the way in to the dashboard home", () => {
    expect(shouldPlayEntrance(FIRST_VISIT)).toBe(true);
    expect(shouldPlayEntrance({ ...FIRST_VISIT, search: "?view=home" })).toBe(true);
    expect(ENTRANCE_SEEN_KEY).toMatch(/^evalative\./);
  });

  test.each([
    ["it has been seen this visit", { hasSeen: true }],
    ["motion is reduced", { prefersReducedMotion: true }],
    ["the browser saves data", { savesData: true }],
    ["the link opens a certain view", { search: "?view=rental" }],
    ["the address carries anything else", { search: "?checkout=done" }],
    ["the link points at part of a view", { hash: "#comparables" }],
  ])("stays away when %s", (_, change) => {
    expect(shouldPlayEntrance({ ...FIRST_VISIT, ...change })).toBe(false);
  });
});

describe("track", () => {
  test("passes through its keyframes, holds at the ends and never overshoots", () => {
    const eased = track([[0, 0], [1, 10], [2, 10], [3, 4]]);
    expect([-1, 0, 1, 2, 3, 9].map(eased)).toEqual([0, 0, 10, 10, 4, 4]);
    for (let at = 0; at <= 3; at += 0.05) {
      expect(eased(at)).toBeGreaterThanOrEqual(0);
      expect(eased(at)).toBeLessThanOrEqual(10 + 1e-9);
    }
  });
});

describe("the story", () => {
  test("starts with the welcome alone and ends with the dashboard flat and in place", () => {
    expect(TEXT.welcome.opacity(0)).toBe(1);
    expect(DASHBOARD.opacity(0)).toBe(0);
    expect(SCENE.build(0)).toBe(0);
    expect([DASHBOARD.opacity, DASHBOARD.dropVh, DASHBOARD.tiltDeg].map((value) => value(STORY_LENGTH))).toEqual([1, 0, 0]);
    expect(Object.values(TEXT).map((moment) => moment.opacity(STORY_LENGTH))).toEqual([0, 0, 0]);
    expect(GROW_IN(5)).toBe(1);
  });

  test("never shows two texts at once", () => {
    for (let at = 0; at <= STORY_LENGTH; at += 0.05) {
      expect(Object.values(TEXT).filter((moment) => moment.opacity(at) > 0.01).length).toBeLessThanOrEqual(1);
    }
  });

  test("has the door open before the camera reaches it, and goes through its middle", () => {
    for (let at = 0; at <= STORY_LENGTH; at += 0.02) {
      if (SCENE.eyeZ(at) > 4.3) continue;
      expect(SCENE.door(at)).toBeGreaterThan(0.95);
      expect(SCENE.eyeX(at)).toBeCloseTo((DOOR.left + DOOR.right) / 2);
      expect(SCENE.eyeY(at)).toBeGreaterThan(DOOR.bottom + 1);
      expect(SCENE.eyeY(at)).toBeLessThan(DOOR.top);
    }
  });
});

describe("the house", () => {
  const house = buildHouse();

  test("boards stop at openings", () => {
    const gap = { left: 2, right: 3, bottom: 1, top: 2 };
    expect(boardSpans(0, 5, 1.5, [gap])).toEqual([[0, 2], [3, 5]]);
    expect(boardSpans(0, 5, 2.5, [gap])).toEqual([[0, 5]]);
  });

  test("is made of real figures and enough lines to read as a house", () => {
    expect(house.lines.length).toBeGreaterThan(600);
    expect(house.panes.length).toBeGreaterThan(8);
    expect(house.lines.flatMap(({ a, b, bulge, order }) => [...a, ...b, ...bulge, order]).every(Number.isFinite)).toBe(true);
    expect(house.lines.every(({ order }) => order >= 0 && order <= 1)).toBe(true);
  });

  test("only the door itself stands in the doorway", () => {
    const blocking = house.lines.filter(({ a, b, kind }) => kind === KIND.house && a[2] === 3 && b[2] === 3 && a[1] === b[1] && a[1] > DOOR.bottom && a[1] < DOOR.top && Math.min(a[0], b[0]) < 0 && Math.max(a[0], b[0]) > 0);
    expect(blocking).toEqual([]);
    expect(house.faces.filter((face) => face.isDoor)).toHaveLength(1);
  });
});
