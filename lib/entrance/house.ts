/**
 * lib/entrance/house.ts
 *
 * The house in the entrance, as the lines its frame goes up in, and the
 * measurements its solid form (solid.ts) shares with them. An invented house,
 * not a customer's. Meters; the front door is centered on x = 0 and faces +z.
 */

export type Vec3 = readonly [number, number, number];

/** What a line belongs to. */
export const KIND = { house: 0, ground: 1 } as const;
export type Kind = (typeof KIND)[keyof typeof KIND];

export interface Line {
  a: Vec3;
  b: Vec3;
  /** Pushes the middle of the line out into a curve. */
  bulge: Vec3;
  kind: Kind;
  /** 0 to 1: when this line finds its place while the house goes up. */
  order: number;
  brightness: number;
  /** Pixels at a normal viewing distance. */
  width: number;
}
export type Quad = readonly [Vec3, Vec3, Vec3, Vec3];
export interface Opening { left: number; right: number; bottom: number; top: number }

export const FLOOR = 0.45;
export const EAVE = 6;
export const LEFT = -5.5;
export const RIGHT = 5.2;
export const FRONT = 3;
export const BACK = -4;
export const RIDGE = { y: 9.2, z: -0.5 } as const;
export const ROOF_EDGE = { y: 5.75, front: 3.55, back: -4.55 } as const;
export const WING = { left: 1.6, right: RIGHT, front: 4.2, peakX: 3.4, peakY: 8.3, meetsRoofZ: 0.55 } as const;
export const PORCH = { left: -5.7, right: 1.6, front: 5.2, backY: 3.55, frontY: 3 } as const;
export const DOOR: Opening = { left: -0.62, right: 0.62, bottom: FLOOR, top: 2.75 };
export const HALL = { half: 1.5, top: 3.1, end: -3.9 } as const;
const BOARD = 0.24;
const NONE: Vec3 = [0, 0, 0];

export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const lerp = (a: Vec3, b: Vec3, t: number): Vec3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
export const steps = (count: number) => Array.from({ length: count }, (_, i) => i);
const orderAt = (y: number) => Math.min(0.85, 0.12 + (y / 10.5) * 0.7);

type Style = Partial<Pick<Line, "kind" | "order" | "brightness" | "width" | "bulge">>;
const EDGE: Style = { brightness: 1, width: 2.2 };
const TRIM: Style = { brightness: 0.75, width: 1.5 };
const FINE: Style = { brightness: 0.26, width: 1.1 };

function line(a: Vec3, b: Vec3, style: Style = EDGE): Line {
  return { a, b, bulge: NONE, kind: KIND.house, order: orderAt((a[1] + b[1]) / 2), brightness: 1, width: 2, ...style };
}
const loop = (points: readonly Vec3[], style?: Style) => points.map((point, i) => line(point, points[(i + 1) % points.length], style));

/** A wall as its own flat sheet: across, and up. */
type Sheet = (across: number, up: number) => Vec3;
const facing = (z: number): Sheet => (x, y) => [x, y, z];
const sideways = (x: number): Sheet => (z, y) => [x, y, z];

const rect = (sheet: Sheet, { left, right, bottom, top }: Opening): Quad => [sheet(left, bottom), sheet(right, bottom), sheet(right, top), sheet(left, top)];

/** The parts of a board at this height that no opening interrupts. */
export function boardSpans(left: number, right: number, y: number, openings: readonly Opening[]): [number, number][] {
  const gaps = openings.filter((gap) => y > gap.bottom && y < gap.top).sort((a, b) => a.left - b.left);
  const starts = [left, ...gaps.map((gap) => gap.right)];
  const ends = [...gaps.map((gap) => gap.left), right];
  return starts.map((start, i): [number, number] => [start, ends[i]]).filter(([start, end]) => end - start > 0.05);
}

function siding(sheet: Sheet, bottom: number, top: number, spanAt: (y: number) => [number, number], openings: readonly Opening[]): Line[] {
  return steps(Math.floor((top - bottom) / BOARD)).flatMap((i) => {
    const y = bottom + (i + 0.5) * BOARD;
    const [left, right] = spanAt(y);
    return boardSpans(left, right, y, openings).map(([from, to]) => line(sheet(from, y), sheet(to, y), FINE));
  });
}

function windowLines(sheet: Sheet, opening: Opening, columns: number): Line[] {
  const { left, right, bottom, top } = opening;
  const edge = 0.09;
  const bars = steps(columns - 1).map((i) => mix(left, right, (i + 1) / columns));
  const middle = mix(bottom, top, 0.55);
  return [
    ...loop(rect(sheet, opening), TRIM),
    ...loop(rect(sheet, { left: left - edge, right: right + edge, bottom: bottom - edge, top: top + edge }), TRIM),
    ...bars.map((x) => line(sheet(x, bottom), sheet(x, top), TRIM)),
    line(sheet(left, middle), sheet(right, middle), TRIM),
  ];
}

export const pane = (left: number, right: number, bottom: number, top: number): Opening => ({ left, right, bottom, top });
export const WINDOWS = {
  front: [pane(-4.7, -3.6, 1.15, 2.7), pane(-2.75, -1.65, 1.15, 2.7), pane(-4.7, -3.6, 4.15, 5.5), pane(-2.45, -1.35, 4.15, 5.5), pane(-0.2, 0.9, 4.15, 5.5)],
  wing: [pane(2.3, 4.5, 1.1, 2.75), pane(2.7, 4.1, 4.05, 5.45)],
  side: [pane(-2.9, -1.7, 1.15, 2.7), pane(0.3, 1.5, 1.15, 2.7), pane(-2.9, -1.7, 4.15, 5.5), pane(0.3, 1.5, 4.15, 5.5)],
} as const;

export const roofHeight = (z: number) => RIDGE.y - Math.abs(z - RIDGE.z) * ((RIDGE.y - ROOF_EDGE.y) / (ROOF_EDGE.front - RIDGE.z));

function box([x0, y0, z0]: Vec3, [x1, y1, z1]: Vec3, style: Style = TRIM): Line[] {
  const base: Vec3[] = [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]];
  const lid = base.map(([x, , z]): Vec3 => [x, y1, z]);
  return [...loop(base, style), ...loop(lid, style), ...steps(4).map((i) => line(base[i], lid[i], style))];
}

function walls(): Line[] {
  const front = facing(FRONT);
  const wing = facing(WING.front);
  const doorGap = { ...DOOR, bottom: 0 };
  const wingSpan = (y: number): [number, number] => {
    const inset = Math.max(0, (y - EAVE) / (WING.peakY - EAVE)) * (WING.peakX - WING.left);
    return [WING.left + inset, WING.right - inset];
  };
  const sideSpan = (y: number): [number, number] => {
    const inset = Math.max(0, (y - EAVE) / (RIDGE.y - EAVE));
    return [mix(BACK, RIDGE.z, inset), mix(FRONT, RIDGE.z, inset)];
  };
  const sides = [LEFT, RIGHT].flatMap((x) => {
    const sheet = sideways(x);
    return [
      ...siding(sheet, 0.1, RIDGE.y - 0.2, sideSpan, WINDOWS.side),
      ...WINDOWS.side.flatMap((opening) => windowLines(sheet, opening, 2)),
      ...[BACK, FRONT].map((z) => line([x, 0, z], [x, EAVE, z])),
      line([x, 0, BACK], [x, 0, FRONT]),
    ];
  });
  return [
    ...siding(front, 0.1, EAVE - 0.1, () => [LEFT, WING.left], [...WINDOWS.front, doorGap]),
    ...siding(wing, 0.1, WING.peakY - 0.2, wingSpan, WINDOWS.wing),
    ...siding(sideways(WING.left), 0.1, EAVE - 0.1, () => [FRONT, WING.front], []),
    ...sides,
    ...WINDOWS.front.flatMap((opening) => windowLines(front, opening, 2)),
    ...windowLines(wing, WINDOWS.wing[0], 3),
    ...windowLines(wing, WINDOWS.wing[1], 2),
    line([WING.left, 0, WING.front], [WING.left, EAVE, WING.front]),
    line([WING.right, 0, WING.front], [WING.right, EAVE, WING.front]),
    line([WING.left, 0, WING.front], [WING.right, 0, WING.front]),
    line([LEFT, 0, BACK], [RIGHT, 0, BACK]),
    line([LEFT, EAVE, BACK], [RIGHT, EAVE, BACK]),
  ];
}

/** A sloping roof between its eave and its ridge, with a course of shingles every so often. */
function slope(eave: readonly [Vec3, Vec3], ridge: readonly [Vec3, Vec3], courses: number): Line[] {
  return [
    line(eave[0], eave[1]), line(ridge[0], ridge[1]), line(eave[0], ridge[0]), line(eave[1], ridge[1]),
    ...steps(courses - 1).map((i) => line(lerp(eave[0], ridge[0], (i + 1) / courses), lerp(eave[1], ridge[1], (i + 1) / courses), { ...FINE, brightness: 0.34 })),
  ];
}

/** Every sloping roof: its eave, and its ridge above. */
export const ROOFS = (() => {
  const [l, r] = [LEFT - 0.35, RIGHT + 0.35];
  const ridge: readonly [Vec3, Vec3] = [[l, RIDGE.y, RIDGE.z], [r, RIDGE.y, RIDGE.z]];
  const wingRidge: readonly [Vec3, Vec3] = [[WING.peakX, WING.peakY, WING.front + 0.4], [WING.peakX, WING.peakY, WING.meetsRoofZ]];
  const wingEave = (x: number): readonly [Vec3, Vec3] => [[x, ROOF_EDGE.y, WING.front + 0.4], [x, ROOF_EDGE.y, ROOF_EDGE.front]];
  return [
    { eave: [[l, ROOF_EDGE.y, ROOF_EDGE.front], [r, ROOF_EDGE.y, ROOF_EDGE.front]], ridge, courses: 18 },
    { eave: [[l, ROOF_EDGE.y, ROOF_EDGE.back], [r, ROOF_EDGE.y, ROOF_EDGE.back]], ridge, courses: 14 },
    { eave: wingEave(WING.left - 0.3), ridge: wingRidge, courses: 13 },
    { eave: wingEave(WING.right + 0.3), ridge: wingRidge, courses: 13 },
    { eave: [[PORCH.left, PORCH.frontY, PORCH.front + 0.15], [PORCH.right, PORCH.frontY, PORCH.front + 0.15]], ridge: [[PORCH.left, PORCH.backY, FRONT], [PORCH.right, PORCH.backY, FRONT]], courses: 8 },
  ] as const satisfies readonly { eave: readonly [Vec3, Vec3]; ridge: readonly [Vec3, Vec3]; courses: number }[];
})();
export const CHIMNEY = { left: -3.7, right: -2.8, back: -2.1, front: -1.3, bottom: roofHeight(-1.6) - 0.5, top: 10.4 } as const;

function roofs(): Line[] {
  const { left, right, back, front, bottom, top } = CHIMNEY;
  return [
    ...ROOFS.flatMap(({ eave, ridge, courses }) => slope(eave, ridge, courses)),
    ...box([left, bottom, back], [right, top, front], EDGE),
    ...box([left - 0.1, top, back - 0.1], [right + 0.1, top + 0.15, front + 0.1], EDGE),
  ];
}

export const POSTS = [-5.4, -3.4, -1.35, 1.35] as const;
export const RAILINGS = [[-5.3, -3.5], [-3.3, -1.45]] as const;
export const STEP = { half: 1.15, count: 3, depth: 0.34 } as const;

function porch(): Line[] {
  const railing = RAILINGS.flatMap(([from, to]) => [
    line([from, 1.35, 5], [to, 1.35, 5], TRIM),
    line([from, 0.62, 5], [to, 0.62, 5], TRIM),
    ...steps(9).map((i) => { const x = mix(from, to, (i + 1) / 10); return line([x, 0.62, 5], [x, 1.35, 5], { ...FINE, brightness: 0.45 }); }),
  ]);
  return [
    ...POSTS.flatMap((x) => box([x - 0.1, FLOOR, 4.9], [x + 0.1, PORCH.frontY, 5.1], EDGE)),
    ...steps(STEP.count).flatMap((i) => box([-STEP.half, 0, PORCH.front], [STEP.half, FLOOR - (i * FLOOR) / STEP.count, PORCH.front + STEP.depth * (i + 1)], TRIM)),
    ...box([PORCH.left, 0, FRONT], [PORCH.right, FLOOR, PORCH.front], TRIM),
    ...railing,
    ...steps(8).map((i) => line([PORCH.left, FLOOR, FRONT + 0.27 * (i + 0.5)], [PORCH.right, FLOOR, FRONT + 0.27 * (i + 0.5)], FINE)),
  ];
}

export const DOOR_PANELS = [pane(-0.44, -0.08, 0.7, 1.45), pane(0.08, 0.44, 0.7, 1.45), pane(-0.44, -0.08, 1.65, 2.5), pane(0.08, 0.44, 1.65, 2.5)] as const;

function door(): Line[] {
  const sheet = facing(FRONT);
  const casing = { left: DOOR.left - 0.14, right: DOOR.right + 0.14, bottom: DOOR.bottom, top: DOOR.top + 0.16 };
  return [...DOOR_PANELS.flatMap((panel) => loop(rect(sheet, panel), { ...TRIM, order: 0.8 })), ...loop(rect(sheet, DOOR), EDGE), ...loop(rect(sheet, casing), EDGE)];
}

/** Beside and behind the house, clear of the words on the left: x, z, height, reach. */
export const TREES = [[8.6, -4.5, 8.6, 2.1], [12.4, -8, 10.4, 2.6], [16.5, -3.5, 7.4, 1.9], [-3.5, -12, 12.4, 2.8], [2.5, -15, 13.4, 3]] as const;
const TIERS = 7;
const BRANCHES = 13;

/** A fir: a trunk, and tiers of branches that hang a little lower and reach further toward the ground. */
function trees(): Line[] {
  return TREES.flatMap(([x, z, height, reach]) => [
    line([x, 0, z], [x, height, z], { brightness: 0.4, width: 1.8, order: 0.3 }),
    ...steps(TIERS).flatMap((tier) => {
      const down = (tier + 1) / TIERS;
      const from = height * (1 - down * 0.78);
      return steps(BRANCHES).map((i) => {
        const angle = ((i + (tier % 2) * 0.5) / BRANCHES) * Math.PI * 2;
        const out = reach * down * (0.88 + 0.12 * Math.sin(i * 2.4 + tier));
        return line([x, from + height * 0.13, z], [x + Math.cos(angle) * out, from - height * 0.03, z + Math.sin(angle) * out], { ...FINE, brightness: 0.3, order: 0.7 - down * 0.35, bulge: [0, -height * 0.02, 0] });
      });
    }),
  ]);
}

function ground(): Line[] {
  const lawn = steps(46).map((i): Line => {
    const z = -16 + i * 0.86;
    return line([-34, 0, z], [34, 0, z + Math.sin(i * 1.7) * 0.5], { kind: KIND.ground, order: (i % 9) * 0.04, brightness: 0.3, width: 1.1, bulge: [0, 0, Math.sin(i * 0.9) * 0.6] });
  });
  const path = [-1.15, 1.15].map((x) => line([x, 0.02, 6.2], [x * 1.25, 0.02, 22], { ...TRIM, order: 0.1 }));
  const slabs = steps(13).map((i) => line([-1.17, 0.02, 7 + i * 1.1], [1.17, 0.02, 7 + i * 1.1], { ...FINE, brightness: 0.4, order: 0.1 }));
  return [...lawn, ...path, ...slabs];
}

export function buildHouse(): Line[] {
  return [...walls(), ...roofs(), ...porch(), ...door(), ...trees(), ...ground()];
}
