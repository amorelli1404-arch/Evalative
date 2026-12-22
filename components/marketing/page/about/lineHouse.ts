// components/marketing/page/about/lineHouse.ts
//
// One small house as lines, seen from the corner of its lot, for the drawings
// on /about (HouseSteps.tsx) and the empty lot of the 404 (EmptyLot.tsx).
// Units are about a yard: x along the street, y towards the reader, z up.
// Everything here is a string for a <path>, worked out on the server.

export type Point = readonly [x: number, y: number, z: number];

const UNIT = 15;
export const VIEW = { width: 340, height: 300 };
const ORIGIN = { x: 142, y: 116 };

const f = (n: number) => String(Math.round(n * 10) / 10);

export function at([x, y, z]: Point): [number, number] {
  return [ORIGIN.x + (x - y) * 0.866 * UNIT, ORIGIN.y + ((x + y) * 0.5 - z) * UNIT];
}

const xy = (p: Point) => {
  const [a, b] = at(p);
  return `${f(a)} ${f(b)}`;
};

export const line = (...points: Point[]) => `M${points.map(xy).join("L")}`;
export const shape = (...points: Point[]) => `${line(...points)}Z`;

/** The house. */
export const W = 10;
export const D = 6.4;
export const H = 3.4;
const RIDGE = 6.6;
const OUT = 0.6; // eaves
const EAVE = H - (OUT * (RIDGE - H)) / (D / 2);

/** A rectangle on the front wall (y = D), from the ground up. */
export const onFront = (x: number, z: number, w: number, h: number, y = D) => shape([x, y, z], [x + w, y, z], [x + w, y, z + h], [x, y, z + h]);
/** The same on the gable wall (x = W). */
export const onGable = (y: number, z: number, w: number, h: number) => shape([W, y, z], [W, y - w, z], [W, y - w, z + h], [W, y, z + h]);

export const LOT = shape([-2.2, -2.2, 0], [W + 2.2, -2.2, 0], [W + 2.2, D + 2.8, 0], [-2.2, D + 2.8, 0]);
export const PINS: Point[] = [
  [-2.2, -2.2, 0],
  [W + 2.2, -2.2, 0],
  [W + 2.2, D + 2.8, 0],
  [-2.2, D + 2.8, 0],
];

export const FRONT = onFront(0, 0, W, H);
export const GABLE = shape([W, 0, 0], [W, D, 0], [W, D, H], [W, D / 2, RIDGE], [W, 0, H]);
export const ROOF_FRONT = shape([-OUT, D + OUT, EAVE], [W + OUT, D + OUT, EAVE], [W + OUT, D / 2, RIDGE], [-OUT, D / 2, RIDGE]);
/** The edge of the far slope, over the gable. */
export const ROOF_EDGE = line([W + OUT, D / 2, RIDGE], [W + OUT, -OUT, EAVE], [W, -OUT * 0.4, EAVE + 0.2]);
export const FOOTPRINT = shape([0, 0, 0], [W, 0, 0], [W, D, 0], [0, D, 0]);
export const PATH = `${line([1.9, D, 0], [1.9, D + 2.8, 0])}${line([3.3, D, 0], [3.3, D + 2.8, 0])}`;

/** Courses of shingles on the front slope. */
export const SHINGLES = [1, 2, 3, 4]
  .map((i) => {
    const t = i / 5;
    const y = D + OUT - t * (D / 2 + OUT);
    const z = EAVE + t * (RIDGE - EAVE);
    return line([-OUT, y, z], [W + OUT, y, z]);
  })
  .join("");

const every = (n: number, from: number, to: number) => Array.from({ length: n }, (_, i) => from + ((to - from) * i) / (n - 1));

/** The timber frame: studs, plates and rafters, all of it visible. */
export const FRAME_BACK = [
  ...every(9, 0, W).map((x) => line([x, 0, 0], [x, 0, H])),
  line([0, 0, H], [W, 0, H]),
  ...every(5, 0, D).map((y) => line([0, y, 0], [0, y, H])),
  line([0, 0, H], [0, D, H]),
  ...every(9, 0, W).map((x) => line([x, 0, H], [x, D / 2, RIDGE])),
].join("");
export const FRAME_FRONT = [
  ...every(9, 0, W).map((x) => line([x, D, 0], [x, D, H])),
  line([0, D, H], [W, D, H]),
  ...every(5, 0, D).map((y) => line([W, y, 0], [W, y, H])),
  line([W, 0, H], [W, D, H]),
  ...every(9, 0, W).map((x) => line([x, D, H], [x, D / 2, RIDGE])),
  line([0, D / 2, RIDGE], [W, D / 2, RIDGE]),
].join("");

/** A measure: its line, the two short lines it hangs on, and the slanted strokes. */
export function measure(a: Point, b: Point, out: Point): string {
  const move = (p: Point, k: number): Point => [p[0] + out[0] * k, p[1] + out[1] * k, p[2] + out[2] * k];
  const [ax, ay] = at(move(a, 1));
  const [bx, by] = at(move(b, 1));
  const tick = (x: number, y: number) => `M${f(x - 4)} ${f(y + 4)}L${f(x + 4)} ${f(y - 4)}`;
  return `${line(move(a, 0.25), move(a, 1.2))}${line(move(b, 0.25), move(b, 1.2))}${line(move(a, 1), move(b, 1))}${tick(ax, ay)}${tick(bx, by)}`;
}
/** Where the figure of a measure stands. */
export function middle(a: Point, b: Point, out: Point): [number, number] {
  return at([(a[0] + b[0]) / 2 + out[0], (a[1] + b[1]) / 2 + out[1], (a[2] + b[2]) / 2 + out[2]]);
}
