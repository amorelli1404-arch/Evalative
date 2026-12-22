// components/marketing/voxels/things.ts
//
// Everything else the cubes build besides the plain houses: the house with a
// drone over it (01), the home with a sign on the lawn (02), the four things a
// verdict goes through (04) and the scales that stay level (05).

import { GROUPS, type ThingName } from "./names";
import { Grid, type Shape } from "./grid";
import { BUILD, renovating, type HouseName } from "./houses";

type Cell = [number, number, number];

/** A round slab: a turned base for the things that have no lawn. */
function plinth(g: Grid, cx: number, cz: number, r: number) {
  const stone = g.mix(226, 214, 194, 0.04);
  const rim = g.mix(196, 146, 46, 0.05);
  for (let x = 0; x < g.w; x++)
    for (let z = 0; z < g.d; z++) {
      const d = Math.hypot(x - cx, z - cz);
      if (d <= r) g.set(x, 0, z, d > r - 1.5 ? rim : stone);
      if (d <= r - 1.5) g.set(x, 1, z, stone);
    }
}

function drone(): Grid {
  const house = BUILD.midcentury();
  const g = new Grid(house.w, 60, house.d);
  g.paints.length = 0;
  g.paints.push(...house.paints);
  for (let y = 0; y < house.h; y++) for (let z = 0; z < house.d; z++) for (let x = 0; x < house.w; x++) g.set(x, y, z, house.at(x, y, z));
  const body = g.mix(246, 240, 228, 0.02);
  const arm = g.mix(48, 42, 40, 0.04);
  const blade = g.mix(212, 175, 55, 0.05);
  const eye = g.mix(255, 190, 96, 0, 1);
  const [cx, cz, y] = [23, 21, 52];
  g.box(cx - 2, y, cz - 3, cx + 3, y + 2, cz + 4, body);
  g.box(cx - 1, y - 1, cz + 2, cx + 2, y - 1, cz + 4, arm);
  g.set(cx, y - 1, cz + 5, eye);
  g.set(cx + 1, y - 1, cz + 5, eye);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
    for (let k = 1; k <= 5; k++) g.set(cx + (sx > 0 ? 3 : -2) + sx * k, y + 2, cz + (sz > 0 ? 4 : -3) + sz * k, arm);
    const [px, pz] = [cx + (sx > 0 ? 8 : -7), cz + (sz > 0 ? 9 : -8)];
    g.set(px, y + 3, pz, arm);
    g.box(px - 3, y + 4, pz, px + 3, y + 4, pz, blade);
    g.box(px, y + 4, pz - 3, px, y + 4, pz + 3, blade);
  }
  return g;
}

function sign(): Grid {
  const g = BUILD.farmhouse();
  const post = g.mix(246, 240, 228, 0.02);
  const board = g.mix(178, 58, 34, 0.04);
  const line = g.mix(250, 238, 214, 0.02);
  const y = 3;
  g.box(32, y, 37, 32, y + 13, 37, post);
  g.box(32, y + 13, 37, 42, y + 13, 37, post);
  g.box(34, y + 5, 37, 42, y + 11, 37, board);
  g.box(35, y + 9, 37, 41, y + 9, 37, line);
  g.box(36, y + 7, 37, 40, y + 7, 37, line);
  return g;
}

/** Four bars that rise: what a formula leaves behind. */
function bars(): Grid {
  const g = new Grid(48, 46, 30);
  plinth(g, 23.5, 14.5, 23);
  const paper = g.mix(246, 238, 222, 0.03);
  const gold = g.mix(206, 156, 50, 0.06);
  const lit = g.mix(255, 188, 92, 0.05, 0.9);
  [12, 19, 27, 38].forEach((tall, i) => {
    const x = 6 + i * 10;
    g.box(x, 2, 10, x + 6, 1 + tall, 18, i === 3 ? gold : paper);
    if (i === 3) g.box(x, tall - 1, 10, x + 6, 1 + tall, 18, lit);
  });
  return g;
}

/** A half round scale with a needle at 84 of 100, as on the sample card. */
function dial(): Grid {
  const g = new Grid(56, 46, 26);
  plinth(g, 27.5, 12.5, 20);
  const paper = g.mix(246, 238, 222, 0.03);
  const dim = g.mix(108, 78, 66, 0.08);
  const lit = g.mix(255, 184, 84, 0.06, 0.95);
  const needle = g.mix(178, 58, 34, 0.03);
  const [cx, cy, zz] = [27.5, 12, 12];
  g.box(24, 2, 10, 31, 9, 14, paper);
  for (let x = 0; x < g.w; x++)
    for (let y = 2; y < g.h; y++) {
      const r = Math.hypot(x - cx, y - cy);
      const turn = 1 - Math.atan2(y - cy, x - cx) / Math.PI; // 0 left, 1 right
      if (y < cy) continue;
      if (r >= 20 && r <= 26.5) g.box(x, y, 10, x, y, 14, Math.abs((turn * 10) % 1) < 0.045 ? paper : turn <= 0.84 ? lit : dim);
      else if (r < 20) g.box(x, y, 11, x, y, 12, paper);
    }
  const a = Math.PI * (1 - 0.84);
  for (let r = 0; r < 23; r += 0.4) for (const w of [-0.6, 0.6]) g.box(Math.round(cx + Math.cos(a) * r - Math.sin(a) * w), Math.round(cy + Math.sin(a) * r + Math.cos(a) * w), zz + 1, Math.round(cx + Math.cos(a) * r - Math.sin(a) * w), Math.round(cy + Math.sin(a) * r + Math.cos(a) * w), zz + 2, needle);
  g.box(25, 10, 11, 30, 14, 15, needle);
  return g;
}

/** The verdict card, standing. */
function card(): Grid {
  const g = new Grid(44, 50, 24);
  plinth(g, 21.5, 11.5, 19);
  const paper = g.mix(248, 241, 227, 0.02);
  const ink = g.mix(52, 40, 38, 0.05);
  const soft = g.mix(206, 190, 166, 0.03);
  const gold = g.mix(206, 156, 50, 0.06);
  const lit = g.mix(255, 186, 88, 0.05, 0.9);
  g.box(6, 2, 10, 37, 47, 13, paper);
  g.box(6, 2, 9, 37, 47, 9, gold);
  const row = (y: number, x1: number, c: number, tall = 1) => g.box(10, y, 14, x1, y + tall, 14, c);
  row(41, 26, ink, 2);
  row(33, 33, lit, 3);
  row(27, 33, soft, 0);
  row(24, 31, soft, 0);
  row(21, 33, soft, 0);
  row(18, 25, soft, 0);
  for (let x = 24; x < 36; x++) for (let y = 5; y < 16; y++) if (Math.hypot(x - 29.5, y - 10) < 5) g.set(x, y, 14, Math.hypot(x - 29.5, y - 10) < 2.6 ? lit : gold);
  return g;
}

/** Checked. */
function tick(): Grid {
  const g = new Grid(52, 46, 26);
  plinth(g, 25.5, 12.5, 21);
  const gold = g.mix(210, 160, 52, 0.06);
  const lit = g.mix(255, 190, 96, 0.05, 0.95);
  const stroke = (x0: number, y0: number, x1: number, y1: number) => {
    for (let t = 0; t <= 1; t += 0.01) {
      const x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
      for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) if (Math.abs(a) + Math.abs(b) <= 5) g.box(Math.round(x + a), Math.round(y + b), 9, Math.round(x + a), Math.round(y + b), 15, gold);
    }
  };
  stroke(10, 21, 21, 9);
  stroke(21, 9, 42, 37);
  for (let x = 0; x < g.w; x++) for (let y = 2; y < g.h; y++) if (g.at(x, y, 15) === gold && g.at(x, y - 2, 15) === gold && g.at(x, y + 2, 15) === gold && g.at(x - 2, y, 15) === gold && g.at(x + 2, y, 15) === gold) g.set(x, y, 15, lit);
  return g;
}

/** Scales with a home on one side and money on the other. They stay level. */
function scales(): Grid {
  const g = new Grid(100, 50, 30);
  plinth(g, 49.5, 14.5, 14);
  const gold = g.mix(206, 156, 50, 0.06);
  const paper = g.mix(246, 238, 222, 0.03);
  const lit = g.mix(255, 186, 88, 0.05, 0.95);
  const chain = g.mix(150, 110, 44, 0.05);
  g.box(46, 2, 12, 53, 4, 17, gold);
  g.box(48, 4, 13, 51, 44, 16, paper);
  g.box(47, 40, 12, 52, 42, 17, gold);
  g.box(10, 43, 13, 89, 45, 16, gold);
  g.box(48, 46, 13, 51, 48, 16, lit);
  for (const side of [0, 1]) {
    const cx = side ? 84.5 : 14.5;
    for (let k = 0; k <= 24; k++) {
      const s = Math.round(1 + (k / 24) * 11);
      for (const dir of [-1, 1]) g.box(Math.round(cx + dir * s), 42 - k, 14, Math.round(cx + dir * s), 42 - k, 15, chain);
    }
    for (let x = 0; x < g.w; x++) for (let z = 0; z < g.d; z++) if (Math.hypot(x - cx, z - 14.5) <= 14) g.set(x, 17, z, Math.hypot(x - cx, z - 14.5) > 12.5 ? gold : paper);
  }
  // A home, at a third of its size.
  const home = BUILD.cottage().small(2);
  for (let y = 1; y < home.h; y++)
    for (let z = 0; z < home.d; z++)
      for (let x = 0; x < home.w; x++) {
        const c = home.at(x, y, z);
        if (!c) continue;
        const p = home.paints[c];
        const at: Cell = [x + 3, y + 17, z + 4];
        if (Math.hypot(at[0] - 14.5, at[2] - 14.5) <= 12.4) g.set(...at, g.reuse(p));
      }
  // Coins.
  [[80, 11, 13], [90, 13, 9], [84, 20, 5]].forEach(([x, z, tall]) => {
    for (let y = 0; y < tall; y++) for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) if (Math.hypot(a, b) <= 4.2 && Math.hypot(x + a - 84.5, z + b - 14.5) <= 12.5) g.set(x + a, 18 + y, z + b, y === tall - 1 ? lit : y % 2 ? gold : chain);
  });
  return g;
}

const THINGS: Record<ThingName, () => Grid> = { works: renovating, drone, sign, bars, dial, card, tick, scales };

/** Builds a house or a thing, or its small copy for the storm, ready for the GPU. */
export function bake(name: HouseName | ThingName, small = false): Shape {
  const grid = (name in BUILD ? BUILD[name as HouseName] : THINGS[name as ThingName])();
  if (small) return grid.small(2).finish(2600);
  const split = GROUPS[name as ThingName];
  return grid.finish(14000, split === undefined ? undefined : (_x, y) => (y >= split ? 1 : 0));
}
