import { describe, expect, test } from "vitest";
import { ENTRANCE_SEEN_KEY, shouldPlayEntrance, type EntranceConditions } from "./gate";
import { DOOR, boardSpans, buildHouse } from "./house";
import { PLANT_FLOATS, buildPlants } from "./plants";
import { MATERIAL, SOLID_ATTRIBUTES, SOLID_FLOATS, aroundOpenings, buildSolid } from "./solid";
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

describe("the frame", () => {
  const lines = buildHouse();

  test("boards stop at openings", () => {
    const gap = { left: 2, right: 3, bottom: 1, top: 2 };
    expect(boardSpans(0, 5, 1.5, [gap])).toEqual([[0, 2], [3, 5]]);
    expect(boardSpans(0, 5, 2.5, [gap])).toEqual([[0, 5]]);
  });

  test("is made of real figures and enough lines to read as a house", () => {
    expect(lines.length).toBeGreaterThan(600);
    expect(lines.flatMap(({ a, b, bulge, order }) => [...a, ...b, ...bulge, order]).every(Number.isFinite)).toBe(true);
    expect(lines.every(({ order }) => order >= 0 && order <= 1)).toBe(true);
  });

  test("is finished before the real house takes its place", () => {
    for (let at = 0; at <= STORY_LENGTH; at += 0.05) expect(SCENE.real(at)).toBeLessThanOrEqual(SCENE.build(at) + 1e-9);
  });
});

describe("the solid house", () => {
  const solid = buildSolid();
  const corners = Array.from({ length: solid.length / SOLID_FLOATS }, (_, i) => solid.slice(i * SOLID_FLOATS, (i + 1) * SOLID_FLOATS));
  const [MATERIAL_AT, SWINGS_AT] = [8, 9];

  test("is whole triangles of real figures, with normals of length one", () => {
    expect(SOLID_ATTRIBUTES.reduce((sum: number, size) => sum + size, 0)).toBe(SOLID_FLOATS);
    expect(corners.length % 3).toBe(0);
    expect(solid.every(Number.isFinite)).toBe(true);
    expect(corners.every((corner) => Math.abs(Math.hypot(...corner.slice(3, 6)) - 1) < 1e-6)).toBe(true);
  });

  test("walls are cut open for windows, and lose nothing else", () => {
    const wall = { left: 0, right: 4, bottom: 0, top: 3 };
    const gap = { left: 1, right: 2, bottom: 1, top: 2 };
    const pieces = aroundOpenings(wall, [gap]);
    const area = pieces.reduce((sum, { left, right, bottom, top }) => sum + (right - left) * (top - bottom), 0);
    expect(area).toBeCloseTo(11);
  });

  test("nothing but the door stands in the way in", () => {
    const triangles = Array.from({ length: corners.length / 3 }, (_, i) => corners.slice(i * 3, i * 3 + 3));
    const blocking = triangles.filter((triangle) => {
      const [xs, ys, zs] = [0, 1, 2].map((axis) => triangle.map((corner) => corner[axis]));
      const isUpright = Math.abs(triangle[0][5]) > 0.9;
      return isUpright && triangle[0][SWINGS_AT] === 0 && triangle[0][MATERIAL_AT] !== MATERIAL.glow && Math.min(...xs) < 0.3 && Math.max(...xs) > -0.3 && Math.min(...ys) < 2.1 && Math.max(...ys) > 1.6 && Math.max(...zs) < 20 && Math.max(...zs) > -3.9;
    });
    expect(blocking).toEqual([]);
  });

  test("the garden leaves the path, the porch and the hall clear", () => {
    const plants = buildPlants();
    expect(plants.length % PLANT_FLOATS).toBe(0);
    expect(plants.every(Number.isFinite)).toBe(true);
    const roots = Array.from({ length: plants.length / PLANT_FLOATS }, (_, i) => plants.slice(i * PLANT_FLOATS, i * PLANT_FLOATS + 3));
    expect(roots.filter(([x, , z]) => Math.abs(x) < 0.85 && z > -4)).toEqual([]);
    expect(buildPlants()).toEqual(plants);
  });
});
