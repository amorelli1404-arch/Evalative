/**
 * lib/entrance/solid.ts
 *
 * The same house (house.ts) as something you could knock on: walls with real
 * window openings, casings, shutters, roofs with thickness, a porch, a paneled
 * door and the hall behind it. Every surface carries a material, which the
 * shaders (components/dashboard/entrance/materials.ts) paint by themselves.
 */

import { CHIMNEY, DOOR, DOOR_PANELS, EAVE, FLOOR, FRONT, BACK, HALL, LEFT, PORCH, POSTS, RAILINGS, RIDGE, RIGHT, ROOFS, STEP, WINDOWS, WING, mix, pane, steps, type Opening, type Vec3 } from "./house";

export const MATERIAL = { siding: 0, trim: 1, shingle: 2, stone: 3, brick: 4, wood: 5, brass: 6, deck: 7, glass: 8, lamp: 9, shutter: 10, plaster: 11, parquet: 12, molding: 13, glow: 14, lawn: 15, paving: 16, iron: 17, rug: 18, picture: 19 } as const;
export type Material = (typeof MATERIAL)[keyof typeof MATERIAL];

/** position 3, normal 3, uv in meters 2, material 1, swings with the door 1, width, height and seed of a pane 3 */
export const SOLID_ATTRIBUTES = [3, 3, 2, 1, 1, 3] as const;
export const SOLID_FLOATS = 13;

type Corner = readonly [point: Vec3, u: number, v: number];
type Extra = readonly [number, number, number];
interface Options { swings?: boolean; extra?: Extra }
const PLAIN: Extra = [0, 0, 0];

/** Two triangles; the corners run counterclockwise seen from outside. */
function quad(corners: readonly [Corner, Corner, Corner, Corner], normal: Vec3, material: Material, { swings = false, extra = PLAIN }: Options = {}): number[] {
  return [0, 1, 2, 0, 2, 3].flatMap((i) => [...corners[i][0], ...normal, corners[i][1], corners[i][2], material, swings ? 1 : 0, ...extra]);
}

/** A wall to build on: `across` it, up, and `out` of it. */
interface Side { at: (across: number, up: number, out: number) => Vec3; across: Vec3; out: Vec3 }
const facingFront = (z: number): Side => ({ at: (a, up, out) => [a, up, z + out], across: [1, 0, 0], out: [0, 0, 1] });
const facingBack = (z: number): Side => ({ at: (a, up, out) => [-a, up, z - out], across: [-1, 0, 0], out: [0, 0, -1] });
const facingLeft = (x: number): Side => ({ at: (a, up, out) => [x - out, up, a], across: [0, 0, 1], out: [-1, 0, 0] });
const facingRight = (x: number): Side => ({ at: (a, up, out) => [x + out, up, -a], across: [0, 0, -1], out: [1, 0, 0] });
const mirrored = ({ left, right, ...rest }: Opening): Opening => ({ ...rest, left: -right, right: -left });
const flip = ([x, y, z]: Vec3): Vec3 => [-x, -y, -z];

function sheet({ at, out }: Side, { left, right, bottom, top }: Opening, depth: number, material: Material, options?: Options): number[] {
  return quad([[at(left, bottom, depth), left, bottom], [at(right, bottom, depth), right, bottom], [at(right, top, depth), right, top], [at(left, top, depth), left, top]], out, material, options);
}

/** A block standing out of a wall, from one depth to another. Its back is left off. */
function block(side: Side, { left, right, bottom, top }: Opening, from: number, to: number, material: Material, options?: Options): number[] {
  const { at, across } = side;
  const end = (a: number, normal: Vec3, isRight: boolean) => {
    const [near, far] = isRight ? [to, from] : [from, to];
    return quad([[at(a, bottom, near), near, bottom], [at(a, bottom, far), far, bottom], [at(a, top, far), far, top], [at(a, top, near), near, top]], normal, material, options);
  };
  const lid = (up: number, normal: Vec3, isTop: boolean) => {
    const [near, far] = isTop ? [to, from] : [from, to];
    return quad([[at(left, up, near), left, near], [at(right, up, near), right, near], [at(right, up, far), right, far], [at(left, up, far), left, far]], normal, material, options);
  };
  return [...sheet(side, { left, right, bottom, top }, to, material, options), ...end(left, flip(across), false), ...end(right, across, true), ...lid(top, [0, 1, 0], true), ...lid(bottom, [0, -1, 0], false)];
}

const WORLD = facingFront(0);
const box = ([x0, y0, z0]: Vec3, [x1, y1, z1]: Vec3, material: Material): number[] => [...block(WORLD, pane(x0, x1, y0, y1), z0, z1, material), ...sheet(facingBack(z0), pane(-x1, -x0, y0, y1), 0, material)];

/** A wall in pieces, so that its openings are really open. */
export function aroundOpenings(wall: Opening, openings: readonly Opening[]): Opening[] {
  const cuts = (low: number, high: number, all: number[]) => Array.from(new Set([low, ...all.filter((cut) => cut > low && cut < high), high])).sort((a, b) => a - b);
  const across = cuts(wall.left, wall.right, openings.flatMap(({ left, right }) => [left, right]));
  const up = cuts(wall.bottom, wall.top, openings.flatMap(({ bottom, top }) => [bottom, top]));
  const pieces = up.slice(1).flatMap((top, j) => across.slice(1).map((right, i) => pane(across[i], right, up[j], top)));
  return pieces.filter((piece) => {
    const [x, y] = [(piece.left + piece.right) / 2, (piece.bottom + piece.top) / 2];
    return !openings.some(({ left, right, bottom, top }) => x > left && x < right && y > bottom && y < top);
  });
}

const RECESS = 0.1;

function window(side: Side, opening: Opening, columns: number, seed: number, hasShutters = false): number[] {
  const { left, right, bottom, top } = opening;
  const { trim, glass, shutter } = MATERIAL;
  const [width, height] = [right - left, top - bottom];
  const middle = mix(bottom, top, 0.52);
  const bar = (area: Opening, to = -0.05) => block(side, area, -RECESS, to, trim);
  const pieces = [
    quad([[side.at(left, bottom, -RECESS), 0, 0], [side.at(right, bottom, -RECESS), width, 0], [side.at(right, top, -RECESS), width, height], [side.at(left, top, -RECESS), 0, height]], side.out, glass, { extra: [width, height, seed] }),
    // The jambs, sill and head close the gap between the wall and the glass.
    bar(pane(left, left + 0.055, bottom, top), 0.02), bar(pane(right - 0.055, right, bottom, top), 0.02),
    bar(pane(left, right, bottom, bottom + 0.07), 0.02), bar(pane(left, right, top - 0.055, top), 0.02),
    bar(pane(left, right, middle - 0.03, middle + 0.03), -0.035),
    ...steps(columns - 1).map((i) => { const x = mix(left, right, (i + 1) / columns); const half = columns > 2 ? 0.045 : 0.014; return bar(pane(x - half, x + half, bottom, top)); }),
    bar(pane(left, right, mix(middle, top, 0.5) - 0.012, mix(middle, top, 0.5) + 0.012), -0.06),
    block(side, pane(left - 0.11, left, bottom - 0.02, top), 0, 0.045, trim), block(side, pane(right, right + 0.11, bottom - 0.02, top), 0, 0.045, trim),
    block(side, pane(left - 0.15, right + 0.15, top, top + 0.15), 0, 0.06, trim), block(side, pane(left - 0.19, right + 0.19, top + 0.15, top + 0.19), 0, 0.11, trim),
    block(side, pane(left - 0.17, right + 0.17, bottom - 0.08, bottom), 0, 0.11, trim),
  ];
  const shutters = [left - 0.13 - width * 0.42, right + 0.13].map((x) => block(side, pane(x, x + width * 0.42, bottom - 0.02, top + 0.02), 0, 0.05, shutter));
  return [...pieces, ...(hasShutters ? shutters : [])].flat();
}

const FOUNDATION = 0.42;

/** The sides of the house that things are built on. */
const SIDES = { front: facingFront(FRONT), wing: facingFront(WING.front), back: facingBack(BACK), left: facingLeft(LEFT), right: facingRight(RIGHT) } as const;

function walls(): number[] {
  const { siding, trim, stone } = MATERIAL;
  const { front, wing, back, left, right } = SIDES;
  const wall = (side: Side, area: Opening, openings: readonly Opening[]) => [
    ...aroundOpenings({ ...area, bottom: FOUNDATION }, openings).flatMap((piece) => sheet(side, piece, 0, siding)),
    ...block(side, pane(area.left, area.right, -0.1, FOUNDATION), 0, 0.05, stone),
    ...block(side, pane(area.left, area.right, FOUNDATION, FOUNDATION + 0.12), 0, 0.045, trim),
    ...block(side, pane(area.left, area.right, EAVE - 0.42, EAVE - 0.1), 0, 0.035, trim),
  ];
  const gable = (side: Side, from: number, to: number, peak: number, height: number) => quad([[side.at(from, EAVE, 0), from, EAVE], [side.at(to, EAVE, 0), to, EAVE], [side.at(peak, height, 0), peak, height], [side.at(peak, height, 0), peak, height]], side.out, siding);
  const corner = (side: Side, at: number, inward: 1 | -1) => block(side, pane(Math.min(at, at + inward * 0.16), Math.max(at, at + inward * 0.16), FOUNDATION, EAVE), 0, 0.05, trim);
  const rightSide = WINDOWS.side.map(mirrored);
  const doorway = pane(DOOR.left, DOOR.right, FLOOR, DOOR.top);
  const vent = pane(WING.peakX - 0.3, WING.peakX + 0.3, 6.55, 7.25);
  return [
    ...aroundOpenings(pane(LEFT, WING.left, FLOOR, EAVE), [...WINDOWS.front, doorway]).flatMap((piece) => sheet(front, piece, 0, siding)),
    ...[pane(LEFT, DOOR.left - 0.14, FLOOR, FLOOR + 0.14), pane(DOOR.right + 0.14, WING.left, FLOOR, FLOOR + 0.14), pane(LEFT, WING.left, EAVE - 0.42, EAVE - 0.1)].flatMap((area) => block(front, area, 0, 0.035, trim)),
    ...wall(wing, pane(WING.left, WING.right, 0, EAVE), WINDOWS.wing),
    ...wall(facingLeft(WING.left), pane(FRONT, WING.front, 0, EAVE), []),
    ...wall(facingRight(WING.right), pane(-WING.front, -FRONT, 0, EAVE), []),
    ...wall(back, pane(-RIGHT, -LEFT, 0, EAVE), []),
    ...wall(left, pane(BACK, FRONT, 0, EAVE), WINDOWS.side),
    ...wall(right, pane(-FRONT, -BACK, 0, EAVE), rightSide),
    ...gable(wing, WING.left, WING.right, WING.peakX, WING.peakY),
    ...gable(left, BACK, FRONT, RIDGE.z, RIDGE.y),
    ...gable(right, -FRONT, -BACK, -RIDGE.z, RIDGE.y),
    ...block(wing, { left: vent.left - 0.09, right: vent.right + 0.09, bottom: vent.bottom - 0.09, top: vent.top + 0.09 }, 0, 0.04, trim),
    ...block(wing, vent, 0, 0.055, MATERIAL.shutter),
    ...corner(front, LEFT, 1), ...corner(wing, WING.left, 1), ...corner(wing, WING.right, -1), ...corner(left, BACK, 1), ...corner(left, FRONT, -1),
    ...corner(right, -FRONT, 1), ...corner(right, -BACK, -1), ...corner(facingLeft(WING.left), WING.front, -1), ...corner(facingRight(WING.right), -WING.front, 1),
  ];
}

const frontWindows = () => WINDOWS.front.flatMap((opening, i) => window(SIDES.front, opening, 2, 0.13 + i * 0.17, opening.bottom > EAVE / 2));
const wingWindows = () => WINDOWS.wing.flatMap((opening, i) => window(SIDES.wing, opening, i === 0 ? 3 : 2, 0.37 + i * 0.4, i === 1));
const sideWindows = () => WINDOWS.side.flatMap((opening, i) => [...window(SIDES.left, opening, 2, 0.21 + i * 0.19), ...window(SIDES.right, mirrored(opening), 2, 0.3 + i * 0.15)]);

/** Gutters and a downspout. */
function gutters(): number[] {
  const { trim, iron } = MATERIAL;
  return [
    ...box([LEFT - 0.35, 5.62, 3.52], [WING.left - 0.3, 5.74, 3.64], trim), ...box([LEFT + 0.02, FOUNDATION, FRONT + 0.05], [LEFT + 0.1, 5.65, FRONT + 0.13], trim),
    ...box([LEFT - 0.35, 5.73, 3.53], [WING.left - 0.3, 5.745, 3.63], iron),
  ];
}

const minus = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const crossed = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: Vec3): Vec3 => { const length = Math.hypot(...a) || 1; return [a[0] / length, a[1] / length, a[2] / length]; };
const lower = ([x, y, z]: Vec3, by: number): Vec3 => [x, y - by, z];

/** A roof with shingles above, boards below, and a face board round its edges. */
function slab({ eave, ridge }: (typeof ROOFS)[number], thickness: number): number[] {
  const { shingle, trim } = MATERIAL;
  const [e0, e1]: readonly Vec3[] = eave;
  const [r0, r1]: readonly Vec3[] = ridge;
  const length = Math.hypot(...minus(e1, e0));
  const rise = Math.hypot(...minus(r0, e0));
  const slant = Math.hypot(...minus(r1, r0)) - length;
  const up = unit(crossed(minus(e1, e0), minus(r0, e0)));
  const normal = up[1] < 0 ? flip(up) : up;
  const edge = (a: Vec3, b: Vec3, out: Vec3) => quad([[lower(a, thickness), 0, 0], [lower(b, thickness), 1, 0], [b, 1, thickness], [a, 0, thickness]], out, trim);
  const along = unit(minus(e1, e0));
  const outward = unit([e0[0] - r0[0], 0, e0[2] - r0[2]]);
  return [
    ...quad([[e0, 0, 0], [e1, length, 0], [r1, length + slant, rise], [r0, 0, rise]], normal, shingle),
    ...quad([[lower(e0, thickness), 0, 0], [lower(e1, thickness), length, 0], [lower(r1, thickness), length, rise], [lower(r0, thickness), 0, rise]], flip(normal), trim),
    ...edge(e0, e1, outward), ...edge(e0, r0, flip(along)), ...edge(e1, r1, along),
  ];
}

function porch(): number[] {
  const { trim, deck, stone, iron, lamp } = MATERIAL;
  const { left, right, front, frontY, backY } = PORCH;
  const posts = POSTS.flatMap((x) => [
    ...box([x - 0.1, FLOOR, 4.9], [x + 0.1, frontY - 0.2, 5.1], trim),
    ...box([x - 0.14, FLOOR, 4.86], [x + 0.14, FLOOR + 0.24, 5.14], trim),
    ...box([x - 0.14, frontY - 0.36, 4.86], [x + 0.14, frontY - 0.22, 5.14], trim),
  ]);
  const railings = RAILINGS.flatMap(([from, to]) => [
    ...box([from, 1.31, 4.95], [to, 1.38, 5.05], trim),
    ...box([from, 0.6, 4.97], [to, 0.66, 5.03], trim),
    ...steps(15).flatMap((i) => { const x = mix(from, to, (i + 1) / 16); return box([x - 0.018, 0.66, 4.982], [x + 0.018, 1.31, 5.018], trim); }),
  ]);
  const stairs = steps(STEP.count).flatMap((i) => {
    const top = FLOOR - (i * FLOOR) / STEP.count;
    return [...box([-STEP.half, -0.1, front], [STEP.half, top - 0.05, front + STEP.depth * (i + 1) - 0.03], stone), ...box([-STEP.half - 0.03, top - 0.05, front], [STEP.half + 0.03, top, front + STEP.depth * (i + 1)], MATERIAL.paving)];
  });
  const lanterns = [-1.02, 1.02].flatMap((x) => [
    ...box([x - 0.055, 1.98, FRONT + 0.07], [x + 0.055, 2.2, FRONT + 0.18], lamp),
    ...box([x - 0.08, 2.2, FRONT + 0.045], [x + 0.08, 2.24, FRONT + 0.205], iron), ...box([x - 0.05, 2.24, FRONT + 0.075], [x + 0.05, 2.29, FRONT + 0.175], iron),
    ...box([x - 0.07, 1.95, FRONT + 0.055], [x + 0.07, 1.98, FRONT + 0.195], iron), ...box([x - 0.03, 2.02, FRONT], [x + 0.03, 2.32, FRONT + 0.05], iron),
    ...[-0.062, 0.05].flatMap((dx) => [0.063, 0.175].flatMap((dz) => box([x + dx, 1.98, FRONT + dz], [x + dx + 0.012, 2.2, FRONT + dz + 0.012], iron))),
  ]);
  const pots = [-1.25, 1.25].flatMap((x) => [...box([x - 0.19, FLOOR, 3.32], [x + 0.19, FLOOR + 0.36, 3.7], iron), ...box([x - 0.22, FLOOR + 0.36, 3.29], [x + 0.22, FLOOR + 0.42, 3.73], iron)]);
  const pathLights = PATH_LIGHTS.flatMap(([x, , z]) => [...box([x - 0.025, 0, z - 0.025], [x + 0.025, 0.4, z + 0.025], iron), ...box([x - 0.05, 0.4, z - 0.05], [x + 0.05, 0.48, z + 0.05], lamp), ...box([x - 0.09, 0.48, z - 0.09], [x + 0.09, 0.51, z + 0.09], iron)]);
  return [
    ...posts, ...railings, ...stairs, ...lanterns, ...pots, ...pathLights,
    ...quad([[[left, FLOOR, front], left, front], [[right, FLOOR, front], right, front], [[right, FLOOR, FRONT], right, FRONT], [[left, FLOOR, FRONT], left, FRONT]], [0, 1, 0], deck),
    ...box([left, -0.1, FRONT], [right, FLOOR - 0.1, front - 0.05], stone), ...box([left - 0.03, FLOOR - 0.1, front - 0.05], [right, FLOOR - 0.005, front + 0.02], trim),
    ...box([left + 0.1, frontY - 0.22, 4.88], [right, frontY + 0.02, 5.12], trim), ...box([left + 0.1, frontY - 0.22, FRONT], [left + 0.32, frontY + 0.02, 4.9], trim),
    ...quad([[[left, frontY - 0.03, FRONT], left, FRONT], [[right, frontY - 0.03, FRONT], right, FRONT], [[right, frontY - 0.03, 5], right, 5], [[left, frontY - 0.03, 5], left, 5]], [0, -1, 0], trim),
    ...quad([[[left + 0.1, frontY - 0.03, FRONT], FRONT, 0], [[left + 0.1, frontY - 0.03, 5.1], 5.1, 0], [[left + 0.1, frontY + 0.03, 5.1], 5.1, 0], [[left + 0.1, backY - 0.05, FRONT], FRONT, 0.5]], [-1, 0, 0], trim),
  ];
}

function door(): number[] {
  const { wood, brass, trim } = MATERIAL;
  const side = facingFront(FRONT);
  const swings: Options = { swings: true, extra: [1, 0, 0] };
  const { left, right, bottom, top } = DOOR;
  const rails = [pane(left, -0.44, bottom, top), pane(-0.08, 0.08, bottom, top), pane(0.44, right, bottom, top), ...[[bottom, 0.7], [1.45, 1.65], [2.5, top]].flatMap(([low, high]) => [pane(-0.44, -0.08, low, high), pane(0.08, 0.44, low, high)])];
  return [
    ...block(side, DOOR, -0.05, -0.028, wood, swings),
    ...rails.flatMap((rail) => block(side, rail, -0.03, 0, wood, swings)),
    ...DOOR_PANELS.flatMap((panel) => block(side, pane(panel.left + 0.06, panel.right - 0.06, panel.bottom + 0.06, panel.top - 0.06), -0.03, -0.01, wood, swings)),
    ...block(side, pane(0.49, 0.555, 1.38, 1.72), 0, 0.012, brass, swings), ...block(side, pane(0.505, 0.54, 1.47, 1.505), 0.012, 0.07, brass, swings),
    ...block(side, pane(0.4, 0.54, 1.47, 1.5), 0.055, 0.08, brass, swings), ...block(side, pane(0.507, 0.538, 1.62, 1.65), 0.012, 0.025, brass, swings),
    ...block(side, pane(left - 0.15, left, bottom, top), -0.04, 0.06, trim), ...block(side, pane(right, right + 0.15, bottom, top), -0.04, 0.06, trim),
    ...block(side, pane(left - 0.19, right + 0.19, top, top + 0.17), -0.04, 0.07, trim), ...block(side, pane(left - 0.23, right + 0.23, top + 0.17, top + 0.21), 0, 0.12, trim),
    ...block(side, pane(left, right, bottom - 0.02, bottom + 0.025), -0.06, 0.1, brass),
  ];
}

const WAY = { half: 0.98, top: 2.7 } as const;

function hall(): number[] {
  const { plaster, parquet, molding, glow, rug, picture, wood, lamp } = MATERIAL;
  const { half, top, end } = HALL;
  const start = FRONT - 0.02;
  const [toRight, toLeft, far] = [facingRight(-half), facingLeft(half), facingFront(end)];
  const long = (side: Side, bottom: number, height: number, depth: number, material: Material) => block(side, side === toRight ? pane(-start, -end, bottom, height) : pane(end, start, bottom, height), 0, depth, material);
  const sides = [toRight, toLeft].flatMap((side) => {
    const spot = (z: number) => (side === toRight ? -z : z);
    return [
      ...sheet(side, side === toRight ? pane(-start, -end, FLOOR, top) : pane(end, start, FLOOR, top), 0, plaster),
      ...long(side, FLOOR, FLOOR + 0.17, 0.025, molding), ...long(side, 1.32, 1.39, 0.03, molding), ...long(side, top - 0.12, top, 0.09, molding),
      ...[2.45, 0.25, -0.35, -1.6, -2.3, -3.05].flatMap((z) => { const at = spot(z); return [pane(at - 0.24, at + 0.24, 0.72, 0.745), pane(at - 0.24, at + 0.24, 1.195, 1.22), pane(at - 0.24, at - 0.215, 0.72, 1.22), pane(at + 0.215, at + 0.24, 0.72, 1.22)].flatMap((area) => block(side, area, 0, 0.018, molding)); }),
      ...[1.35].flatMap((z) => { const at = spot(z); return [
        ...block(side, pane(at - 0.46, at + 0.46, FLOOR, 2.6), 0, 0.02, molding),
        ...[pane(at - 0.6, at - 0.46, FLOOR, 2.6), pane(at + 0.46, at + 0.6, FLOOR, 2.6), pane(at - 0.64, at + 0.64, 2.6, 2.75)].flatMap((area) => block(side, area, 0, 0.06, molding)),
        ...[pane(at - 0.33, at + 0.33, 0.65, 1.35), pane(at - 0.33, at + 0.33, 1.55, 2.42)].flatMap((area) => block(side, area, 0.02, 0.035, molding)),
      ]; }),
      ...[-0.75, -2.35].flatMap((z) => { const at = spot(z); return [...block(side, pane(at - 0.36, at + 0.36, 1.65, 2.35), 0, 0.03, wood), ...sheet(side, pane(at - 0.31, at + 0.31, 1.7, 2.3), 0.032, picture)]; }),
    ];
  });
  const flat = (y: number, up: 1 | -1, halfWidth: number, from: number, to: number, material: Material) => quad([[[-halfWidth, y, from], -halfWidth, from], [[halfWidth, y, from], halfWidth, from], [[halfWidth, y, to], halfWidth, to], [[-halfWidth, y, to], -halfWidth, to]], [0, up, 0], material);
  return [
    ...sides,
    ...flat(FLOOR, 1, half, start, end - 0.06, parquet), ...flat(top, -1, half, start, end, molding), ...flat(FLOOR + 0.012, 1, 0.52, 2.1, -3.2, rug),
    ...[pane(-half, -WAY.half, FLOOR, top), pane(WAY.half, half, FLOOR, top), pane(-WAY.half, WAY.half, WAY.top, top)].flatMap((area) => sheet(far, area, 0, plaster)),
    ...[pane(-WAY.half - 0.15, -WAY.half, FLOOR, WAY.top), pane(WAY.half, WAY.half + 0.15, FLOOR, WAY.top), pane(-WAY.half - 0.19, WAY.half + 0.19, WAY.top, WAY.top + 0.16)].flatMap((area) => block(far, area, -0.06, 0.05, molding)),
    ...sheet(facingFront(end - 0.06), pane(-WAY.half, WAY.half, FLOOR, WAY.top), 0, glow),
    ...[1.5, -1.4].flatMap((z) => box([-0.16, top - 0.09, z - 0.16], [0.16, top - 0.01, z + 0.16], lamp)),
  ];
}

/** Small lamps along the path, which the shaders also light the ground with. */
export const PATH_LIGHTS: readonly Vec3[] = [[-1.65, 0.42, 7.9], [1.65, 0.42, 7.9], [-1.75, 0.42, 11.6], [1.75, 0.42, 11.6]];

function grounds(): number[] {
  const flat = (halfWidth: number, y: number, from: number, to: number, material: Material) => quad([[[-halfWidth, y, from], -halfWidth, from], [[halfWidth, y, from], halfWidth, from], [[halfWidth, y, to], halfWidth, to], [[-halfWidth, y, to], -halfWidth, to]], [0, 1, 0], material);
  return [...flat(90, 0, 60, -80, MATERIAL.lawn), ...flat(1.2, 0.02, 40, PORCH.front, MATERIAL.paving)];
}

function chimney(): number[] {
  const { left, right, back, front, bottom, top } = CHIMNEY;
  return [
    ...box([left, bottom, back], [right, top, front], MATERIAL.brick), ...box([left - 0.09, top, back - 0.09], [right + 0.09, top + 0.14, front + 0.09], MATERIAL.paving),
    ...box([left + 0.22, top + 0.14, back + 0.2], [right - 0.22, top + 0.42, front - 0.2], MATERIAL.brick),
  ];
}
const roofs = () => ROOFS.flatMap((roof, i) => slab(roof, i === ROOFS.length - 1 ? 0.12 : 0.2));

/** A part of the house at a time. */
export function* solidParts(): Generator<number[]> {
  for (const part of [walls, frontWindows, wingWindows, sideWindows, gutters, roofs, porch, door, hall, grounds, chimney]) yield part();
}

/** Triangles, SOLID_FLOATS numbers to a corner. */
export const buildSolid = (): number[] => Array.from(solidParts()).flat();
