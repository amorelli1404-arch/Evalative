/**
 * lib/entrance/plants.ts
 *
 * What grows round the entrance's house, as cards: small pictures of a sprig,
 * a fir branch or a tuft of grass, each turned toward the camera about its own
 * stem. The same garden on every visit.
 */

import { FLOOR, TREES, steps, type Vec3 } from "./house";

export const PLANT = { leaf: 0, fir: 1, grass: 2 } as const;
/** root 3, stem 3, the way it faces 3, half width, picture, tint 3 */
export const PLANT_ATTRIBUTES = [3, 3, 3, 3] as const;
export const PLANT_FLOATS = 12;

/** The same scattered numbers on every visit. */
export function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

type Random = () => number;
const card = (root: Vec3, stem: Vec3, facing: Vec3, halfWidth: number, picture: number, tint: number): number[] => [...root, ...stem, ...facing, halfWidth, picture, tint];

/** A direction picked evenly from the whole sphere. */
function anyWay(random: Random): Vec3 {
  const y = random() * 2 - 1;
  const angle = random() * Math.PI * 2;
  const flat = Math.sqrt(1 - y * y);
  return [Math.cos(angle) * flat, y, Math.sin(angle) * flat];
}

function fir([x, z, height, reach]: (typeof TREES)[number], random: Random): number[] {
  const tiers = Math.round(height * 5);
  return steps(tiers).flatMap((tier) => {
    const up = tier / tiers;
    const y = height * (0.07 + up * 0.92);
    const length = reach * Math.pow(1 - up, 0.85) + 0.16;
    return steps(Math.round(8 + 9 * (1 - up))).flatMap((): number[] => {
      const angle = random() * Math.PI * 2;
      const [dx, dz] = [Math.cos(angle), Math.sin(angle)];
      const own = length * (0.72 + random() * 0.36);
      const start = random() < 0.4 ? own * 0.4 : 0;
      return card([x + dx * start, y + (random() - 0.5) * 0.2 - start * 0.2, z + dz * start], [dx * (own - start), (0.12 - 0.42 * (1 - up)) * (own - start), dz * (own - start)], [dx * 0.75, 0.6, dz * 0.75], 0.2 + (own - start) * 0.24, PLANT.fir, random());
    });
  });
}

function shrub([x, y, z]: Vec3, radius: number, random: Random): number[] {
  return steps(Math.round(220 + radius * 900)).flatMap(() => {
    const [dx, dy, dz] = anyWay(random);
    // Some leaves sit deep inside, so no light shows through.
    const out = radius * (random() < 0.4 ? 0.25 + random() * 0.45 : 0.74 + random() * 0.26);
    const stem = anyWay(random);
    const size = 0.06 + random() * 0.055;
    return card([x + dx * out, y + Math.max(-y, dy * out * 0.86), z + dz * out], [(dx + stem[0] * 0.7) * size, (Math.abs(dy) + 0.4 + stem[1] * 0.5) * size, (dz + stem[2] * 0.7) * size], [dx, dy, dz], size * 0.62, PLANT.leaf, random());
  });
}

const SHRUBS: readonly (readonly [x: number, z: number, radius: number])[] = [
  [2.15, 4.85, 0.46], [3, 4.95, 0.52], [3.85, 4.9, 0.47], [4.7, 4.9, 0.55],
  [-5.3, 5.75, 0.5], [-4.35, 5.7, 0.43], [-3.5, 5.75, 0.5], [-2.65, 5.7, 0.42], [-1.85, 5.75, 0.46],
  [-6.15, 2, 0.5], [-6.15, 0.9, 0.44], [-6.2, -0.3, 0.55], [-6.15, -1.6, 0.46], [-6.2, -2.9, 0.58],
];
const isPaved = (x: number, z: number) => Math.abs(x) < 1.24 && z > 5;
const isBuilt = (x: number, z: number) => x > -5.9 && x < 5.5 && z < 5.4;

function grass(count: number, random: Random): number[] {
  return steps(count).flatMap((): number[] => {
    // Thickest near the path and the house, where the camera comes closest.
    const x = (random() + random() + random() - 1.5) * 13 - 1;
    const z = 1 + Math.pow(random(), 1.2) * 19;
    if (isPaved(x, z) || isBuilt(x, z)) return [];
    const height = 0.04 + random() * 0.06;
    return card([x, -0.01, z], [(random() - 0.5) * 0.06, height, (random() - 0.5) * 0.06], [0, 1, 0], 0.07 + random() * 0.07, PLANT.grass, random());
  });
}

export function buildPlants(): number[] {
  const random = seeded(71);
  return [
    ...TREES.flatMap((tree) => fir(tree, random)),
    ...SHRUBS.flatMap(([x, z, radius]) => shrub([x, radius * 0.8, z], radius, random)),
    ...[-1.25, 1.25].flatMap((x) => shrub([x, FLOOR + 0.68, 3.51], 0.3, random)),
    ...grass(22000, random),
  ];
}
