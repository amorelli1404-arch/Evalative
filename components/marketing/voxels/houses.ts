// components/marketing/voxels/houses.ts
//
// The houses the pixel storm carries and builds: eight kinds one meets on
// American streets, put together cell by cell. Drawn for this site, after no
// real address. The front looks at +z; the ground is y 0 to 2.

import { Grid, hash } from "./grid";

export type HouseName = "craftsman" | "farmhouse" | "brownstone" | "midcentury" | "ranch" | "colonial" | "victorian" | "cottage";

const W = 48;
const H = 46;
const D = 44;
const GROUND = 3;

/** Lawn on a slab of earth, a street edge at the front and a path to the door. */
function lot(g: Grid, path: [number, number] | null, w = [1, W - 2], d = [1, D - 2]) {
  const grass = g.mix(98, 118, 62, 0.16);
  const earth = g.mix(92, 66, 48, 0.12);
  const walk = g.mix(196, 184, 168, 0.05);
  const curb = g.mix(158, 148, 138, 0.05);
  g.box(w[0], 0, d[0], w[1], 1, d[1], earth);
  g.box(w[0], 2, d[0], w[1], 2, d[1], grass);
  g.box(w[0], 2, d[1] - 3, w[1], 2, d[1] - 1, walk);
  g.box(w[0], 2, d[1], w[1], 2, d[1], curb);
  if (path) g.box(path[0], 2, 20, path[1], 2, d[1] - 1, walk);
  return { grass, earth, walk, curb };
}

/** An oak: trunk and a few clumps. */
function oak(g: Grid, x: number, z: number, height: number, r: number, seed = 0) {
  const bark = g.mix(84, 58, 42, 0.1);
  const leaf = g.mix(78, 98, 48, 0.2);
  const lightLeaf = g.mix(112, 124, 58, 0.18);
  g.box(x, GROUND, z, x + 1, GROUND + height, z + 1, bark);
  g.clump(x + 0.5, GROUND + height + r * 0.5, z + 0.5, r, r * 0.86, leaf);
  g.clump(x - r * 0.5, GROUND + height + r * 0.2, z + 1.5, r * 0.62, r * 0.5, lightLeaf);
  g.clump(x + r * 0.6, GROUND + height + r * (0.9 + 0.2 * hash(seed, 1, 1)), z, r * 0.58, r * 0.5, lightLeaf);
}

/** A tall Los Angeles palm. */
function palm(g: Grid, x: number, z: number, height: number) {
  const trunk = g.mix(118, 88, 66, 0.12);
  const frond = g.mix(82, 104, 52, 0.18);
  for (let y = 0; y < height; y++) {
    g.set(x + Math.round(Math.sin(y / 9) * 0.8), GROUND + y, z, trunk);
    g.set(x + Math.round(Math.sin((y + 1) / 9) * 0.8), GROUND + y, z, trunk);
  }
  const top = GROUND + height;
  const cx = x + Math.round(Math.sin(height / 9) * 0.8);
  for (let a = 0; a < 9; a++) {
    const t = (a / 9) * Math.PI * 2;
    for (let r = 0; r <= 6; r++) {
      const y = top + Math.round(1.4 + r * 0.55 - r * r * 0.17);
      g.set(Math.round(cx + Math.cos(t) * r), y, Math.round(z + Math.sin(t) * r), frond);
      if (r > 1 && r < 6) g.set(Math.round(cx + Math.cos(t) * r), y - 1, Math.round(z + Math.sin(t) * r), frond);
    }
  }
}

function hedge(g: Grid, x0: number, x1: number, z0: number, z1: number, h: number) {
  const leaf = g.mix(70, 92, 48, 0.2);
  g.box(x0, GROUND, z0, x1, GROUND + h - 1, z1, (x, y, z) => (y === GROUND + h - 1 && hash(x, y, z) < 0.22 ? -1 : leaf));
}

function flowers(g: Grid, x0: number, x1: number, z: number, c: number) {
  for (let x = x0; x <= x1; x++) if (hash(x, z, 5) > 0.45) g.set(x, GROUND, z, c);
}

const GLASS: [number, number, number, number, number] = [255, 172, 84, 0.1, 1];

/** Low gable, deep porch on stone piers. With `works`: a ladder, a scaffold and one half-painted wall. */
function craftsman(works = false): Grid {
  const g = new Grid(W, H, D);
  lot(g, [22, 26]);
  const wall = g.mix(112, 128, 108, 0.05);
  const fresh = g.mix(206, 178, 128, 0.04);
  const trim = g.mix(236, 224, 200, 0.03);
  const roof = g.mix(92, 66, 54, 0.14);
  const stone = g.mix(150, 134, 118, 0.18);
  const wood = g.mix(150, 98, 58, 0.08);
  const door = g.mix(150, 62, 38, 0.04);
  const glass = g.mix(...GLASS);
  const lamp = g.mix(255, 190, 96, 0, 1);

  const y0 = GROUND;
  g.box(8, y0, 8, 39, y0 + 1, 27, stone); // foundation
  g.box(8, y0 + 2, 8, 39, y0 + 12, 27, (x, y) => (works && x > 27 - (y % 3) ? fresh : wall));
  // The big roof, its ridge from left to right, and the porch gable in front of it.
  g.gable(8, 39, 8, 27, y0 + 13, "x", 0.62, roof, wall, 3, 2);
  g.box(12, y0, 28, 35, y0 + 1, 35, stone);
  g.box(12, y0 + 2, 28, 35, y0 + 2, 35, wood);
  for (const x of [12, 19, 27, 33]) {
    g.box(x, y0 + 2, 33, x + 2, y0 + 5, 35, stone);
    g.box(x, y0 + 6, 34, x + 1, y0 + 11, 35, trim);
  }
  g.box(12, y0 + 12, 28, 35, y0 + 12, 35, trim);
  g.gable(12, 35, 28, 35, y0 + 13, "z", 0.5, roof, trim, 2, 2);
  g.pane("front", 20, y0 + 14, 35, 8, 3, glass, wood, 1);
  // Rail.
  g.box(15, y0 + 5, 35, 18, y0 + 5, 35, trim);
  g.box(30, y0 + 5, 35, 32, y0 + 5, 35, trim);
  // Steps.
  g.box(21, y0, 36, 27, y0 + 1, 36, stone);
  g.box(21, y0, 37, 27, y0, 37, stone);
  // Door and windows behind the porch.
  g.pane("front", 22, y0 + 3, 27, 4, 8, door, trim);
  g.set(24, y0 + 9, 27, glass);
  g.set(23, y0 + 9, 27, glass);
  g.pane("front", 13, y0 + 5, 27, 6, 5, glass, trim, 2);
  g.pane("front", 29, y0 + 5, 27, 6, 5, glass, trim, 2);
  g.set(24, y0 + 11, 30, lamp);
  g.pane("left", 12, y0 + 5, 8, 4, 5, glass, trim, 1);
  g.pane("left", 20, y0 + 5, 8, 4, 5, glass, trim, 1);
  // Chimney.
  g.box(38, y0, 14, 41, y0 + 24, 18, stone);
  g.box(37, y0 + 25, 13, 42, y0 + 25, 19, trim);
  if (works) {
    const pole = g.mix(214, 150, 58, 0.04);
    for (const x of [30, 36, 42]) g.box(x, y0, 31, x, y0 + 16, 31, pole);
    for (const x of [36, 42]) g.box(x, y0, 37, x, y0 + 16, 37, pole);
    for (const y of [8, 15]) {
      g.box(36, y0 + y, 31, 42, y0 + y, 37, wood);
      g.box(36, y0 + y + 1, 37, 42, y0 + y + 1, 37, pole);
    }
    for (let y = 0; y < 15; y += 2) g.box(38, y0 + y, 37, 40, y0 + y, 37, pole);
    const bucket = g.mix(230, 226, 214, 0.02);
    g.box(38, y0 + 9, 33, 39, y0 + 10, 34, bucket);
  }
  hedge(g, 5, 11, 29, 31, 3);
  if (!works) hedge(g, 37, 43, 29, 31, 3);
  flowers(g, 5, 18, 33, g.mix(214, 112, 62, 0.12));
  oak(g, 4, 14, 14, 6.4, 3);
  return g;
}

/** White boards, steep black gables, a porch along the whole front, a sign on the lawn. */
function farmhouse(): Grid {
  const g = new Grid(W, H, D);
  lot(g, [20, 24]);
  const wall = g.mix(238, 232, 220, 0.025);
  const seam = g.mix(214, 206, 192, 0.02);
  const roof = g.mix(54, 50, 52, 0.08);
  const dark = g.mix(44, 40, 40, 0.04);
  const deck = g.mix(156, 118, 84, 0.08);
  const door = g.mix(166, 108, 58, 0.05);
  const glass = g.mix(...GLASS);
  const lamp = g.mix(255, 190, 96, 0, 1);
  const y0 = GROUND;
  const boards = (x: number, _y: number, z: number) => ((x + z) % 3 === 0 ? seam : wall);
  g.box(7, y0, 10, 38, y0 + 15, 26, boards);
  g.gable(7, 38, 10, 26, y0 + 16, "x", 1, roof, wall, 2, 2);
  // Two steep gables to the front.
  for (const [a, b] of [[8, 19], [27, 38]] as const) {
    g.box(a, y0, 20, b, y0 + 17, 28, boards);
    g.gable(a, b, 14, 28, y0 + 18, "z", 1.25, roof, wall, 2, 2);
    g.pane("front", a + 4, y0 + 12, 28, 4, 5, glass, dark, 1);
    g.pane("front", a + 5, y0 + 21, 28, 2, 3, glass, dark);
  }
  // Porch.
  g.box(6, y0, 29, 40, y0 + 1, 35, deck);
  for (const x of [6, 14, 26, 33, 39]) g.box(x, y0 + 2, 34, x + 1, y0 + 9, 35, wall);
  g.box(5, y0 + 10, 28, 41, y0 + 10, 36, roof);
  g.box(6, y0 + 11, 28, 40, y0 + 11, 33, roof);
  g.box(20, y0, 36, 24, y0, 37, deck);
  g.pane("front", 20, y0 + 2, 26, 4, 8, door, dark);
  g.box(21, y0 + 6, 26, 22, y0 + 8, 26, glass);
  g.pane("front", 10, y0 + 3, 28, 7, 6, glass, dark, 2);
  g.pane("front", 29, y0 + 3, 28, 7, 6, glass, dark, 2);
  g.set(22, y0 + 9, 31, lamp);
  g.set(10, y0 + 9, 31, lamp);
  g.set(35, y0 + 9, 31, lamp);
  g.pane("left", 13, y0 + 4, 7, 4, 6, glass, dark, 1);
  g.box(21, y0 + 18, 13, 24, y0 + 33, 16, g.mix(140, 82, 62, 0.14));
  // A sign post on the lawn: sell it, or rent it out?
  const post = g.mix(240, 236, 226, 0.02);
  g.box(42, y0, 38, 42, y0 + 9, 38, post);
  g.box(39, y0 + 9, 38, 42, y0 + 9, 38, post);
  g.box(38, y0 + 4, 38, 41, y0 + 8, 38, g.mix(200, 148, 44, 0.04));
  hedge(g, 2, 5, 28, 34, 3);
  hedge(g, 8, 17, 36, 37, 2);
  hedge(g, 28, 36, 36, 37, 2);
  oak(g, 42, 12, 16, 5.4, 9);
  return g;
}

/** Three brownstones with stoops and cornices, one flat to let. */
function brownstone(): Grid {
  const g = new Grid(W, H, D);
  const { walk } = lot(g, null, [2, W - 3], [6, D - 2]);
  g.box(2, 2, 30, W - 3, 2, D - 3, walk);
  const glass = g.mix(...GLASS);
  const dim = g.mix(62, 66, 84, 0.08);
  const lamp = g.mix(255, 190, 96, 0, 1);
  const trim = g.mix(196, 160, 124, 0.05);
  const iron = g.mix(38, 34, 36, 0.03);
  const y0 = GROUND;
  const fronts = [g.mix(132, 80, 58, 0.09), g.mix(166, 110, 78, 0.08), g.mix(112, 62, 52, 0.09)];
  const heights = [34, 37, 33];
  for (let n = 0; n < 3; n++) {
    const x = 4 + n * 14;
    const top = y0 + heights[n];
    g.box(x, y0, 10, x + 12, top, 29, fronts[n]);
    // Cornice.
    g.box(x, top - 1, 30, x + 12, top, 30, trim);
    g.box(x, top + 1, 9, x + 12, top + 1, 31, iron);
    for (let i = x; i <= x + 12; i += 2) g.set(i, top - 2, 30, trim);
    // Three floors of windows over the parlour floor.
    for (let f = 0; f < 3; f++)
      for (const wx of [x + 2, x + 8]) {
        const y = y0 + 12 + f * 8;
        const on = hash(n, f, wx) > 0.34;
        g.pane("front", wx, y, 29, 3, 5, on ? glass : dim, trim, 0);
        g.box(wx - 1, y - 2, 30, wx + 3, y - 2, 30, trim);
      }
    // Stoop, door, railing.
    for (let s = 0; s < 6; s++) g.box(x + 7, y0, 30 + s, x + 11, y0 + 5 - s, 30 + s, trim);
    g.pane("front", x + 8, y0 + 5, 29, 3, 5, n === 1 ? g.mix(38, 62, 56, 0.03) : g.mix(68, 36, 30, 0.03), trim);
    g.set(x + 9, y0 + 9, 29, glass);
    for (let s = 0; s < 6; s += 1) g.set(x + 7, y0 + 7 - s, 30 + s, iron);
    g.set(x + 7, y0 + 10, 30, lamp);
    g.pane("front", x + 2, y0 + 5, 29, 3, 4, glass, trim, 1);
  }
  const leaf = g.mix(104, 116, 56, 0.2);
  const bark = g.mix(84, 58, 42, 0.1);
  for (const x of [8, 37]) {
    g.box(x, y0, 38, x, y0 + 11, 38, bark);
    g.clump(x, y0 + 14, 38, 4.4, 4, leaf);
  }
  // Street lamp.
  g.box(23, y0, 39, 23, y0 + 12, 39, iron);
  g.box(22, y0 + 13, 38, 24, y0 + 14, 40, lamp);
  return g;
}

/** Los Angeles, about 1960: flat roofs, glass, a pool and palms. */
function midcentury(): Grid {
  const g = new Grid(W, H, D);
  lot(g, null);
  const wall = g.mix(234, 224, 206, 0.03);
  const wood = g.mix(158, 98, 56, 0.1);
  const roof = g.mix(248, 240, 224, 0.02);
  const stone = g.mix(134, 116, 104, 0.18);
  const frame = g.mix(46, 40, 38, 0.03);
  const glass = g.mix(255, 168, 82, 0.08, 0.92);
  const lamp = g.mix(255, 190, 96, 0, 1);
  const deck = g.mix(204, 188, 166, 0.05);
  const water = g.mix(72, 178, 196, 0.08, 0.42);
  const y0 = GROUND;
  g.box(4, 2, 26, 44, 2, 38, deck);
  g.box(4, y0, 8, 43, y0, 26, deck);
  // The long glass room.
  g.box(6, y0 + 1, 9, 30, y0 + 9, 22, wall);
  for (let x = 7; x <= 29; x++) for (let y = 1; y <= 8; y++) g.set(x, y0 + y, 22, x % 6 === 1 ? frame : glass);
  for (let z = 11; z <= 21; z++) for (let y = 1; y <= 8; y++) g.set(6, y0 + y, z, z % 5 === 0 ? frame : glass);
  g.box(3, y0 + 10, 6, 33, y0 + 11, 27, roof);
  g.box(3, y0 + 10, 27, 33, y0 + 10, 27, wood);
  // The upper room, on a stone wall.
  g.box(28, y0 + 1, 8, 42, y0 + 11, 20, stone);
  g.box(24, y0 + 12, 7, 43, y0 + 19, 23, wood);
  for (let x = 25; x <= 42; x++) for (let y = 13; y <= 18; y++) g.set(x, y0 + y, 23, x % 6 === 0 ? frame : glass);
  for (let z = 14; z <= 22; z++) for (let y = 13; y <= 18; y++) g.set(24, y0 + y, z, z % 5 === 0 ? frame : glass);
  g.box(21, y0 + 20, 4, 45, y0 + 21, 26, roof);
  g.box(28, y0 + 1, 21, 28, y0 + 11, 22, stone);
  g.pane("front", 34, y0 + 1, 20, 4, 7, g.mix(214, 118, 46, 0.03), frame);
  g.set(33, y0 + 8, 21, lamp);
  // Pool.
  g.box(8, 2, 29, 27, 2, 35, water);
  g.box(7, y0, 28, 28, y0, 28, roof);
  g.box(7, y0, 36, 28, y0, 36, roof);
  g.box(7, y0, 28, 7, y0, 36, roof);
  g.box(28, y0, 28, 28, y0, 36, roof);
  // Two loungers.
  for (const x of [32, 37]) {
    g.box(x, y0, 29, x + 2, y0, 34, wood);
    g.box(x, y0 + 1, 29, x + 2, y0 + 1, 34, wall);
    g.box(x, y0 + 2, 29, x + 2, y0 + 3, 29, wall);
  }
  hedge(g, 40, 45, 38, 40, 2);
  palm(g, 45, 30, 28);
  palm(g, 3, 12, 33);
  palm(g, 41, 5, 38);
  return g;
}

/** The sample home: one long floor, a garage, a lit porch. */
function ranch(): Grid {
  const g = new Grid(W, H, D);
  lot(g, [18, 21]);
  const wall = g.mix(218, 200, 172, 0.035);
  const brick = g.mix(164, 98, 72, 0.13);
  const roof = g.mix(98, 78, 68, 0.13);
  const trim = g.mix(244, 236, 220, 0.02);
  const door = g.mix(46, 74, 78, 0.03);
  const drive = g.mix(178, 168, 156, 0.05);
  const glass = g.mix(...GLASS);
  const lamp = g.mix(255, 190, 96, 0, 1);
  const y0 = GROUND;
  g.box(30, 2, 28, 42, 2, D - 3, drive);
  g.box(4, y0, 9, 29, y0 + 9, 24, (_x, y) => (y < y0 + 3 ? brick : wall));
  g.box(29, y0, 11, 43, y0 + 10, 28, (_x, y) => (y < y0 + 3 ? brick : wall));
  g.hip(4, 30, 9, 24, y0 + 10, 0.55, roof, 3);
  g.gable(29, 43, 11, 28, y0 + 11, "z", 0.62, roof, trim, 2, 2);
  // Garage door with a row of lit panes.
  g.box(31, y0, 28, 41, y0 + 8, 28, trim);
  for (let y = 0; y < 8; y++) for (let x = 32; x <= 40; x++) g.set(x, y0 + y, 28, y === 6 && x % 2 === 0 ? glass : y % 2 === 0 ? trim : wall);
  g.pane("front", 34, y0 + 13, 28, 4, 2, glass, trim);
  // Porch.
  g.box(14, y0, 25, 27, y0, 28, drive);
  g.box(13, y0 + 9, 25, 28, y0 + 9, 29, trim);
  g.box(13, y0 + 10, 25, 28, y0 + 10, 29, roof);
  for (const x of [14, 27]) g.box(x, y0 + 1, 28, x, y0 + 8, 28, trim);
  g.pane("front", 18, y0 + 1, 24, 4, 7, door, trim);
  g.set(20, y0 + 6, 24, glass);
  g.set(19, y0 + 6, 24, glass);
  g.set(23, y0 + 7, 25, lamp);
  g.pane("front", 6, y0 + 4, 24, 6, 4, glass, trim, 2);
  g.pane("front", 24, y0 + 4, 24, 3, 4, glass, trim, 0);
  g.pane("left", 12, y0 + 4, 4, 5, 4, glass, trim, 2);
  g.box(9, y0 + 11, 12, 12, y0 + 20, 15, brick);
  // Mailbox, hedges, trees.
  g.box(27, y0, 39, 27, y0 + 4, 39, trim);
  g.box(26, y0 + 5, 38, 28, y0 + 6, 40, g.mix(170, 58, 40, 0.03));
  hedge(g, 5, 12, 26, 27, 3);
  flowers(g, 4, 15, 29, g.mix(222, 140, 74, 0.14));
  oak(g, 6, 34, 9, 5.2, 4);
  oak(g, 44, 6, 14, 5, 6);
  return g;
}

/** Brick, two storeys, everything in pairs. */
function colonial(): Grid {
  const g = new Grid(W, H, D);
  lot(g, [22, 25]);
  const brick = g.mix(158, 86, 64, 0.11);
  const trim = g.mix(244, 238, 226, 0.02);
  const roof = g.mix(74, 68, 72, 0.12);
  const shut = g.mix(34, 46, 48, 0.03);
  const door = g.mix(24, 26, 28, 0.02);
  const glass = g.mix(...GLASS);
  const lamp = g.mix(255, 190, 96, 0, 1);
  const y0 = GROUND;
  g.box(7, y0, 9, 40, y0 + 19, 27, brick);
  g.box(7, y0 + 20, 8, 40, y0 + 20, 28, trim);
  g.gable(7, 40, 9, 27, y0 + 21, "x", 0.78, roof, brick, 1, 2);
  for (const y of [3, 12])
    for (const x of [10, 16, 29, 35]) {
      g.pane("front", x, y0 + y, 27, 3, 5, glass, trim, 1);
      g.box(x - 2, y0 + y, 28, x - 2, y0 + y + 4, 28, shut);
      g.box(x + 4, y0 + y, 28, x + 4, y0 + y + 4, 28, shut);
    }
  g.pane("front", 22, y0 + 12, 27, 4, 5, glass, trim, 1);
  g.pane("front", 22, y0 + 1, 27, 4, 7, door, trim);
  g.box(22, y0 + 7, 27, 25, y0 + 7, 27, glass);
  g.box(19, y0, 28, 28, y0, 32, trim);
  for (const x of [20, 27]) g.box(x, y0 + 1, 31, x, y0 + 8, 31, trim);
  g.box(19, y0 + 9, 28, 28, y0 + 9, 32, trim);
  g.gable(19, 28, 28, 32, y0 + 10, "z", 0.6, trim, trim, 0, 1);
  g.set(24, y0 + 8, 29, lamp);
  // Dormers and two chimneys.
  for (const x of [12, 22, 32]) {
    g.box(x, y0 + 22, 20, x + 4, y0 + 27, 26, trim);
    g.pane("front", x + 1, y0 + 23, 26, 3, 3, glass, trim);
    g.gable(x, x + 4, 19, 26, y0 + 28, "z", 1, roof, trim, 1, 1);
  }
  for (const x of [5, 40]) g.box(x, y0, 16, x + 2, y0 + 35, 20, brick);
  g.pane("left", 13, y0 + 3, 7, 3, 5, glass, trim, 1);
  g.pane("left", 20, y0 + 12, 7, 3, 5, glass, trim, 1);
  hedge(g, 8, 18, 30, 31, 3);
  hedge(g, 29, 39, 30, 31, 3);
  oak(g, 3, 32, 11, 4.6, 2);
  oak(g, 43, 30, 12, 4.4, 5);
  return g;
}

/** Tall and narrow, with a round corner tower and too many colours. */
function victorian(): Grid {
  const g = new Grid(W, H, D);
  lot(g, [26, 29], [5, 42], [3, D - 2]);
  const wall = g.mix(186, 132, 100, 0.04);
  const scale = g.mix(150, 92, 78, 0.12);
  const trim = g.mix(246, 234, 208, 0.02);
  const roof = g.mix(66, 62, 74, 0.12);
  const gold = g.mix(200, 148, 44, 0.05);
  const door = g.mix(92, 38, 34, 0.03);
  const glass = g.mix(...GLASS);
  const lamp = g.mix(255, 190, 96, 0, 1);
  const y0 = GROUND;
  g.box(11, y0, 9, 35, y0 + 24, 27, (_x, y) => (y > y0 + 14 ? scale : wall));
  g.box(10, y0 + 13, 8, 36, y0 + 14, 28, trim);
  g.gable(11, 35, 9, 27, y0 + 25, "z", 1.1, roof, scale, 2, 2);
  g.pane("front", 21, y0 + 27, 27, 4, 4, glass, trim, 1);
  // Corner tower.
  const cx = 11, cz = 27;
  for (let y = 0; y < 30; y++)
    for (let x = -6; x <= 6; x++)
      for (let z = -6; z <= 6; z++) {
        const r = Math.hypot(x, z);
        if (r > 6.2) continue;
        const band = y === 13 || y === 14 || y === 28 || y === 29;
        const a = Math.atan2(z, x);
        const slot = Math.abs(((a / Math.PI) * 4 + 8) % 1 - 0.5) < 0.3;
        const window = slot && ((y >= 4 && y <= 9) || (y >= 18 && y <= 24)) && r > 5;
        g.set(cx + x, y0 + y, cz + z, band ? trim : window ? glass : y > 14 ? scale : wall);
      }
  for (let y = 0; y < 12; y++)
    for (let x = -7; x <= 7; x++)
      for (let z = -7; z <= 7; z++) if (Math.hypot(x, z) <= 7.2 * (1 - y / 12)) g.set(cx + x, y0 + 30 + y, cz + z, roof);
  g.box(cx, y0 + 41, cz, cx, y0 + 42, cz, gold);
  // Porch.
  g.box(17, y0, 28, 36, y0 + 1, 34, trim);
  for (const x of [18, 24, 31, 35]) g.box(x, y0 + 2, 34, x, y0 + 9, 34, trim);
  g.box(17, y0 + 10, 28, 36, y0 + 10, 35, gold);
  g.box(17, y0 + 11, 28, 36, y0 + 11, 34, roof);
  g.box(25, y0, 35, 30, y0, 36, trim);
  g.pane("front", 26, y0 + 2, 27, 4, 8, door, trim);
  g.box(27, y0 + 7, 27, 28, y0 + 8, 27, glass);
  g.set(28, y0 + 9, 31, lamp);
  g.pane("front", 19, y0 + 4, 27, 4, 6, glass, trim, 1);
  g.pane("front", 20, y0 + 16, 27, 4, 6, glass, trim, 1);
  g.pane("front", 28, y0 + 16, 27, 4, 6, glass, trim, 1);
  g.box(31, y0 + 25, 13, 33, y0 + 42, 16, scale);
  g.pane("left", 12, y0 + 4, 11, 4, 6, glass, trim, 1);
  hedge(g, 19, 24, 36, 37, 2);
  hedge(g, 31, 37, 36, 37, 2);
  flowers(g, 7, 17, 37, g.mix(206, 96, 84, 0.16));
  oak(g, 38, 12, 14, 4, 8);
  return g;
}

/** A first home: small, one window, one door. */
function cottage(): Grid {
  const g = new Grid(W, H, D);
  lot(g, [26, 28], [8, 40], [6, D - 3]);
  const wall = g.mix(232, 214, 178, 0.035);
  const trim = g.mix(248, 242, 230, 0.02);
  const roof = g.mix(138, 78, 58, 0.14);
  const door = g.mix(58, 92, 88, 0.03);
  const glass = g.mix(...GLASS);
  const lamp = g.mix(255, 190, 96, 0, 1);
  const y0 = GROUND;
  g.box(13, y0, 12, 35, y0 + 9, 27, wall);
  g.gable(13, 35, 12, 27, y0 + 10, "x", 0.95, roof, wall, 2, 2);
  g.box(22, y0, 28, 32, y0, 31, trim);
  g.box(23, y0 + 1, 31, 23, y0 + 7, 31, trim);
  g.box(31, y0 + 1, 31, 31, y0 + 7, 31, trim);
  g.gable(22, 32, 24, 31, y0 + 8, "z", 0.9, roof, trim, 1, 2);
  g.pane("front", 26, y0 + 1, 27, 3, 6, door, trim);
  g.set(27, y0 + 5, 27, glass);
  g.set(27, y0 + 7, 29, lamp);
  g.pane("front", 15, y0 + 3, 27, 5, 4, glass, trim, 2);
  g.pane("left", 17, y0 + 3, 13, 4, 4, glass, trim, 1);
  g.box(15, y0 + 14, 16, 17, y0 + 23, 18, g.mix(150, 92, 70, 0.14));
  const fence = g.mix(246, 240, 228, 0.02);
  for (let x = 9; x <= 39; x++) if (x < 25 || x > 29) g.box(x, y0, 37, x, y0 + (x % 2 ? 2 : 1), 37, fence);
  hedge(g, 14, 20, 29, 30, 2);
  flowers(g, 13, 21, 31, g.mix(222, 140, 74, 0.14));
  oak(g, 36, 16, 9, 4.4, 7);
  return g;
}

export const BUILD: Record<HouseName, () => Grid> = {
  craftsman: () => craftsman(false),
  farmhouse,
  brownstone,
  midcentury,
  ranch,
  colonial,
  victorian,
  cottage,
};

/** The decision "renovate now, or wait?" gets the bungalow with the work under way. */
export const renovating = () => craftsman(true);
