/**
 * lib/entrance/house.ts
 *
 * The house in the entrance, as data: the lines it is drawn with, the faces
 * that hide what is behind them, and the panes that light up. An invented
 * house, not a customer's. Meters; the front door is centered on x = 0 and
 * faces +z.
 */

export type Vec3 = readonly [number, number, number];

/** What a line belongs to. The door swings, and the hall is only seen once it does. */
export const KIND = { house: 0, door: 1, hall: 2, ground: 3 } as const;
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
export interface Face { quad: Quad; isDoor: boolean; shade: number }
export interface Opening { left: number; right: number; bottom: number; top: number }
export interface House { lines: Line[]; faces: Face[]; panes: Quad[] }

const FLOOR = 0.45;
const EAVE = 6;
const LEFT = -5.5;
const RIGHT = 5.2;
const FRONT = 3;
const BACK = -4;
const RIDGE = { y: 9.2, z: -0.5 } as const;
const ROOF_EDGE = { y: 5.75, front: 3.55, back: -4.55 } as const;
const WING = { left: 1.6, right: RIGHT, front: 4.2, peakX: 3.4, peakY: 8.3, meetsRoofZ: 0.55 } as const;
const PORCH = { left: -5.7, right: 1.6, front: 5.2, backY: 3.55, frontY: 3 } as const;
export const DOOR: Opening = { left: -0.62, right: 0.62, bottom: FLOOR, top: 2.75 };
export const HALL = { half: 1.5, top: 3.1, end: -3.9 } as const;
const BOARD = 0.24;
const NONE: Vec3 = [0, 0, 0];

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const lerp = (a: Vec3, b: Vec3, t: number): Vec3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const steps = (count: number) => Array.from({ length: count }, (_, i) => i);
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

const pane = (left: number, right: number, bottom: number, top: number): Opening => ({ left, right, bottom, top });
const WINDOWS = {
  front: [pane(-4.7, -3.6, 1.15, 2.7), pane(-2.75, -1.65, 1.15, 2.7), pane(-4.7, -3.6, 4.15, 5.5), pane(-2.45, -1.35, 4.15, 5.5), pane(-0.2, 0.9, 4.15, 5.5)],
  wing: [pane(2.3, 4.5, 1.1, 2.75), pane(2.7, 4.1, 4.05, 5.45)],
  side: [pane(-2.9, -1.7, 1.15, 2.7), pane(0.3, 1.5, 1.15, 2.7), pane(-2.9, -1.7, 4.15, 5.5), pane(0.3, 1.5, 4.15, 5.5)],
} as const;

const roofHeight = (z: number) => RIDGE.y - Math.abs(z - RIDGE.z) * ((RIDGE.y - ROOF_EDGE.y) / (ROOF_EDGE.front - RIDGE.z));

function box([x0, y0, z0]: Vec3, [x1, y1, z1]: Vec3, style: Style = TRIM): { lines: Line[]; faces: Quad[] } {
  const base: Vec3[] = [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]];
  const lid = base.map(([x, , z]): Vec3 => [x, y1, z]);
  const sides = steps(4).map((i): Quad => [base[i], base[(i + 1) % 4], lid[(i + 1) % 4], lid[i]]);
  return { lines: [...loop(base, style), ...loop(lid, style), ...steps(4).map((i) => line(base[i], lid[i], style))], faces: [...sides, [lid[0], lid[1], lid[2], lid[3]]] };
}

function walls(): { lines: Line[]; faces: Quad[] } {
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
  return {
    lines: [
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
    ],
    faces: [
      rect(front, pane(LEFT, DOOR.left, 0, EAVE)),
      rect(front, pane(DOOR.right, WING.left, 0, EAVE)),
      rect(front, pane(DOOR.left, DOOR.right, DOOR.top, EAVE)),
      rect(front, pane(DOOR.left, DOOR.right, 0, FLOOR)),
      rect(wing, pane(WING.left, WING.right, 0, EAVE)),
      [wing(WING.left, EAVE), wing(WING.right, EAVE), wing(WING.peakX, WING.peakY), wing(WING.peakX, WING.peakY)],
      rect(sideways(WING.left), pane(FRONT, WING.front, 0, EAVE)),
      rect(sideways(WING.right), pane(FRONT, WING.front, 0, EAVE)),
      rect(facing(BACK), pane(LEFT, RIGHT, 0, EAVE)),
      ...[LEFT, RIGHT].flatMap((x): Quad[] => [rect(sideways(x), pane(BACK, FRONT, 0, EAVE)), [[x, EAVE, BACK], [x, EAVE, FRONT], [x, RIDGE.y, RIDGE.z], [x, RIDGE.y, RIDGE.z]]]),
    ],
  };
}

/** A sloping roof between its eave and its ridge, with a course of shingles every so often. */
function slope(eave: readonly [Vec3, Vec3], ridge: readonly [Vec3, Vec3], courses: number): { lines: Line[]; faces: Quad[] } {
  return {
    lines: [
      line(eave[0], eave[1]), line(ridge[0], ridge[1]), line(eave[0], ridge[0]), line(eave[1], ridge[1]),
      ...steps(courses - 1).map((i) => line(lerp(eave[0], ridge[0], (i + 1) / courses), lerp(eave[1], ridge[1], (i + 1) / courses), { ...FINE, brightness: 0.34 })),
    ],
    faces: [[eave[0], eave[1], ridge[1], ridge[0]]],
  };
}

function roofs(): { lines: Line[]; faces: Quad[] } {
  const [l, r] = [LEFT - 0.35, RIGHT + 0.35];
  const ridge = [[l, RIDGE.y, RIDGE.z], [r, RIDGE.y, RIDGE.z]] as const;
  const wingRidge = [[WING.peakX, WING.peakY, WING.front + 0.4], [WING.peakX, WING.peakY, WING.meetsRoofZ]] as const;
  const wingEave = (x: number) => [[x, ROOF_EDGE.y, WING.front + 0.4], [x, ROOF_EDGE.y, ROOF_EDGE.front]] as const;
  const chimneyBase = roofHeight(-1.6) - 0.5;
  const chimney = box([-3.7, chimneyBase, -2.1], [-2.8, 10.4, -1.3], EDGE);
  const parts = [
    slope([[l, ROOF_EDGE.y, ROOF_EDGE.front], [r, ROOF_EDGE.y, ROOF_EDGE.front]], ridge, 18),
    slope([[l, ROOF_EDGE.y, ROOF_EDGE.back], [r, ROOF_EDGE.y, ROOF_EDGE.back]], ridge, 14),
    slope(wingEave(WING.left - 0.3), wingRidge, 13),
    slope(wingEave(WING.right + 0.3), wingRidge, 13),
    slope([[PORCH.left, PORCH.frontY, PORCH.front + 0.15], [PORCH.right, PORCH.frontY, PORCH.front + 0.15]], [[PORCH.left, PORCH.backY, FRONT], [PORCH.right, PORCH.backY, FRONT]], 8),
    chimney,
    box([-3.8, 10.4, -2.2], [-2.7, 10.55, -1.2], EDGE),
    { lines: steps(9).map((i) => line([-3.7, chimneyBase + 0.6 + i * 0.22, -1.3], [-2.8, chimneyBase + 0.6 + i * 0.22, -1.3], FINE)).filter(({ a }) => a[1] < 10.35), faces: [] },
  ];
  return { lines: parts.flatMap((part) => part.lines), faces: parts.flatMap((part) => part.faces) };
}

function porch(): { lines: Line[]; faces: Quad[] } {
  const posts = [-5.4, -3.4, -1.35, 1.35].map((x) => box([x - 0.1, FLOOR, 4.9], [x + 0.1, PORCH.frontY, 5.1], EDGE));
  const railing = [[-5.3, -3.5], [-3.3, -1.45]].flatMap(([from, to]) => [
    line([from, 1.35, 5], [to, 1.35, 5], TRIM),
    line([from, 0.62, 5], [to, 0.62, 5], TRIM),
    ...steps(9).map((i) => { const x = mix(from, to, (i + 1) / 10); return line([x, 0.62, 5], [x, 1.35, 5], { ...FINE, brightness: 0.45 }); }),
  ]);
  const treads = steps(3).map((i) => box([-1.15, 0, PORCH.front], [1.15, FLOOR - (i * FLOOR) / 3, PORCH.front + 0.34 * (i + 1)], TRIM));
  const boards = steps(8).map((i) => line([PORCH.left, FLOOR, FRONT + 0.27 * (i + 0.5)], [PORCH.right, FLOOR, FRONT + 0.27 * (i + 0.5)], FINE));
  const deck = box([PORCH.left, 0, FRONT], [PORCH.right, FLOOR, PORCH.front], TRIM);
  const all = [...posts, ...treads, deck];
  return { lines: [...all.flatMap((part) => part.lines), ...railing, ...boards], faces: all.flatMap((part) => part.faces) };
}

function door(): { lines: Line[]; face: Quad } {
  const sheet = facing(FRONT);
  const swinging: Style = { ...TRIM, kind: KIND.door, order: 0.8 };
  const panels = [pane(-0.44, -0.08, 0.7, 1.45), pane(0.08, 0.44, 0.7, 1.45), pane(-0.44, -0.08, 1.65, 2.5), pane(0.08, 0.44, 1.65, 2.5)];
  const casing = { left: DOOR.left - 0.14, right: DOOR.right + 0.14, bottom: DOOR.bottom, top: DOOR.top + 0.16 };
  return {
    lines: [
      ...loop(rect(sheet, DOOR), { ...swinging, ...EDGE }),
      ...panels.flatMap((panel) => loop(rect(sheet, panel), swinging)),
      line([0.46, 1.5, FRONT + 0.05], [0.46, 1.64, FRONT + 0.05], { ...swinging, brightness: 2.4, width: 4 }),
      ...loop(rect(sheet, DOOR), EDGE),
      ...loop(rect(sheet, casing), EDGE),
    ],
    face: rect(sheet, DOOR),
  };
}

function hall(): { lines: Line[]; faces: Quad[] } {
  const inside: Style = { ...FINE, kind: KIND.hall, order: 0.9, brightness: 0.4 };
  const { half, top, end } = HALL;
  const start = FRONT - 0.02;
  const corners: readonly (readonly [number, number])[] = [[-half, FLOOR], [half, FLOOR], [half, top], [-half, top]];
  const frames = [1.4, -0.9].flatMap((z) => [-half, half].flatMap((x) => {
    const sheet = sideways(x);
    return [...loop(rect(sheet, pane(z - 0.55, z + 0.55, FLOOR, 2.65)), { ...inside, brightness: 0.8, width: 1.6 }), ...loop(rect(sheet, pane(z - 0.38, z + 0.38, FLOOR + 0.2, 2.45)), inside)];
  }));
  return {
    lines: [
      ...corners.map(([x, y]) => line([x, y, start], [x, y, end], { ...inside, brightness: 0.9, width: 1.8 })),
      ...steps(13).map((i) => { const x = mix(-half, half, (i + 1) / 14); return line([x, FLOOR, start], [x, FLOOR, end], inside); }),
      ...[-half, half].flatMap((x) => [0.62, 1.15].map((y) => line([x, y, start], [x, y, end], inside))),
      ...frames,
    ],
    faces: [
      [[-half, FLOOR, start], [half, FLOOR, start], [half, FLOOR, end], [-half, FLOOR, end]],
      [[-half, top, start], [half, top, start], [half, top, end], [-half, top, end]],
      [[-half, FLOOR, start], [-half, top, start], [-half, top, end], [-half, FLOOR, end]],
      [[half, FLOOR, start], [half, top, start], [half, top, end], [half, FLOOR, end]],
    ],
  };
}

/** Beside and behind the house, clear of the words on the left: x, z, height, reach. */
const TREES = [[8.6, -4.5, 8.6, 2.1], [12.4, -8, 10.4, 2.6], [16.5, -3.5, 7.4, 1.9], [-3.5, -12, 12.4, 2.8], [2.5, -15, 13.4, 3]] as const;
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

export function buildHouse(): House {
  const parts = [walls(), roofs(), porch()];
  const entry = door();
  const inside = hall();
  const lift = 0.02;
  return {
    lines: [...parts.flatMap((part) => part.lines), ...entry.lines, ...inside.lines, ...trees(), ...ground()],
    faces: [
      ...[...parts.flatMap((part) => part.faces), ...inside.faces].map((quad, i): Face => ({ quad, isDoor: false, shade: 0.5 + (i % 3) * 0.2 })),
      { quad: entry.face, isDoor: true, shade: 1 },
    ],
    panes: [
      ...WINDOWS.front.map((opening) => rect(facing(FRONT + lift), opening)),
      ...WINDOWS.wing.map((opening) => rect(facing(WING.front + lift), opening)),
      ...WINDOWS.side.flatMap((opening) => [rect(sideways(LEFT - lift), opening), rect(sideways(RIGHT + lift), opening)]),
    ],
  };
}
