// components/marketing/page/about/EmptyLot.tsx
//
// The 404's lot: the same ground the cube houses stand on, in cubes and seen
// from the same side (voxels/names.ts HOUSE_POSE), surveyed and staked, with
// the house that isn't there in dashes. A still drawing, worked out on the
// server. Decorative: the page says it in words.

import { HOUSE_POSE } from "../../voxels/names";

type Point = readonly [x: number, y: number, z: number];

// One unit is one cube of the ground: x along the street, y up, z towards the reader.
const WIDE = 20;
const DEEP = 17;
const WALK = 3; // the pavement, in front
const EARTH = 1.7;
const UNIT = 20;

const [yaw, pitch] = HOUSE_POSE;
const COS = Math.cos(yaw);
const SIN = Math.sin(yaw);
const ORIGIN = { x: 212, y: 152 };
export const VIEW = { width: 590, height: 372 };

const f = (n: number) => String(Math.round(n * 10) / 10);

function at([x, y, z]: Point): [number, number] {
  return [ORIGIN.x + (x * COS + z * SIN) * UNIT, ORIGIN.y + ((z * COS - x * SIN) * Math.sin(pitch) - y * Math.cos(pitch)) * UNIT];
}
const xy = (p: Point) => at(p).map(f).join(" ");
const line = (...points: Point[]) => `M${points.map(xy).join("L")}`;
const shape = (...points: Point[]) => `${line(...points)}Z`;

/** The three sides one sees of a block, front first. */
function block([x, y, z]: Point, w: number, h: number, d: number) {
  return [
    shape([x, y, z + d], [x + w, y, z + d], [x + w, y + h, z + d], [x, y + h, z + d]),
    shape([x + w, y, z], [x + w, y, z + d], [x + w, y + h, z + d], [x + w, y + h, z]),
    shape([x, y + h, z], [x + w, y + h, z], [x + w, y + h, z + d], [x, y + h, z + d]),
  ];
}

/** The same scatter every time. */
const chance = (a: number, b: number) => {
  const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return n - Math.floor(n);
};

const GRASS = ["#4b5a34", "#38472a", "#2c3a22", "#54653a"];
const STONE = ["#a89cb4", "#988ca4", "#b9aec4"];
const DIRT = ["#4a3224", "#3a251a", "#2c1b13"];

/**
 * The cubes of a surface as a tile that repeats, small enough that they are as
 * large as the neighbours' cubes. A surface is flat, so the tile lies on it by
 * the surface's own two directions.
 */
const CUBE = 0.42;
interface Surface {
  id: string;
  size: readonly [number, number];
  colours: string[];
  from: Point;
  right: Point;
  down: Point;
}
const SURFACES: Surface[] = [
  { id: "grass", size: [20, 20], colours: GRASS, from: [0, 0, 0], right: [1, 0, 0], down: [0, 0, 1] },
  { id: "stone", size: [15, 7], colours: STONE, from: [0, 0, DEEP - WALK], right: [1, 0, 0], down: [0, 0, 1] },
  { id: "front", size: [19, 5], colours: DIRT.slice(0, 2), from: [0, 0, DEEP], right: [1, 0, 0], down: [0, -1, 0] },
  { id: "side", size: [17, 5], colours: DIRT.slice(1), from: [WIDE, 0, DEEP], right: [0, 0, -1], down: [0, -1, 0] },
];

function Tile({ id, size: [w, h], colours, from, right, down }: Surface) {
  const [ox, oy] = at(from);
  const along = (p: Point) => {
    const [x, y] = at([from[0] + p[0], from[1] + p[1], from[2] + p[2]]);
    return `${((x - ox) * CUBE).toFixed(3)} ${((y - oy) * CUBE).toFixed(3)}`;
  };
  const paths = colours.map(() => "");
  for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) paths[Math.floor(chance(x + w, y + h) * colours.length)] += `M${x} ${y}h1v1h-1z`;
  return (
    <pattern id={`lot-${id}`} width={w} height={h} patternUnits="userSpaceOnUse" patternTransform={`matrix(${along(right)} ${along(down)} ${f(ox)} ${f(oy)})`}>
      <path d={`M0 0h${w}v${h}H0z`} fill={colours[0]} />
      {paths.map((d, i) => (i ? <path key={i} d={d} fill={colours[i]} /> : null))}
    </pattern>
  );
}
const LAWN = shape([0, 0, 0], [WIDE, 0, 0], [WIDE, 0, DEEP - WALK], [0, 0, DEEP - WALK]);
const PAVEMENT = shape([0, 0, DEEP - WALK], [WIDE, 0, DEEP - WALK], [WIDE, 0, DEEP], [0, 0, DEEP]);
const FRONT_SIDE = shape([0, 0, DEEP], [WIDE, 0, DEEP], [WIDE, -EARTH, DEEP], [0, -EARTH, DEEP]);
const RIGHT_SIDE = shape([WIDE, 0, 0], [WIDE, 0, DEEP], [WIDE, -EARTH, DEEP], [WIDE, -EARTH, 0]);
const KERB = shape([0, 0, DEEP], [WIDE, 0, DEEP], [WIDE, -0.45, DEEP], [0, -0.45, DEEP]) + shape([WIDE, 0, DEEP - WALK], [WIDE, 0, DEEP], [WIDE, -0.45, DEEP], [WIDE, -0.45, DEEP - WALK]);

/** The house that isn't there: its walls, roof, door and windows as dashes. */
const HOUSE = { x: 4.5, z: 3, w: 11.5, d: 7, h: 4.6, ridge: 8.6, out: 0.7 };
const { x: X, z: Z, w: W, d: D, h: H, ridge: R, out: O } = HOUSE;
const FRONT = Z + D;
const EAVE = H - (O * (R - H)) / (D / 2);
const onFront = (x: number, y: number, w: number, h: number) => shape([x, y, FRONT], [x + w, y, FRONT], [x + w, y + h, FRONT], [x, y + h, FRONT]);
const FOOTPRINT = shape([X, 0, Z], [X + W, 0, Z], [X + W, 0, FRONT], [X, 0, FRONT]);
const GHOST = [
  line([X, 0, FRONT], [X + W, 0, FRONT], [X + W, 0, Z]), // on the ground only the sides one would see
  line([X, 0, FRONT], [X, EAVE + 0.4, FRONT]),
  line([X + W, 0, FRONT], [X + W, EAVE + 0.4, FRONT]),
  line([X + W, 0, Z], [X + W, H, Z]),
  shape([X - O, EAVE, FRONT + O], [X + W + O, EAVE, FRONT + O], [X + W + O, R, Z + D / 2], [X - O, R, Z + D / 2]),
  line([X + W + O, R, Z + D / 2], [X + W + O, EAVE, Z - O]),
  onFront(X + 1.6, 0, 2, 3.2),
  onFront(X + 5.4, 1.3, 1.9, 1.7),
  onFront(X + 8.4, 1.3, 1.9, 1.7),
].join("");

/** The survey: four stakes with a string between them. */
const EDGE = 1.4;
const STAKES: Point[] = [
  [EDGE, 0, EDGE],
  [WIDE - EDGE, 0, EDGE],
  [WIDE - EDGE, 0, DEEP - WALK - EDGE],
  [EDGE, 0, DEEP - WALK - EDGE],
];
const STRING = shape(...STAKES.map(([x, , z]) => [x, 1.5, z] as Point));

function Stake({ at: [x, , z] }: { at: Point }) {
  const [front, side, top] = block([x - 0.16, 0, z - 0.16], 0.32, 2.1, 0.32);
  const [flagFront, flagSide, flagTop] = block([x + 0.16, 1.35, z - 0.12], 1.15, 0.7, 0.24);
  return (
    <>
      <path d={front} fill="#d8b98a" />
      <path d={side} fill="#8a6a44" />
      <path d={top} fill="#f0d9b0" />
      <path d={flagFront} fill="#e8823a" />
      <path d={flagSide} fill="#9c4a1c" />
      <path d={flagTop} fill="#ffab63" />
    </>
  );
}

const TUFTS: Point[] = [[2.6, 0, 9.6], [17, 0, 3.4], [11.2, 0, 11.6], [17.4, 0, 9.4], [3, 0, 2.6]];

/** The board at the pavement, where a house has its number. */
const BOARD = { x: 14.6, z: DEEP - WALK - 0.2, w: 4.4, h: 2.5, up: 1.4 };
const [bx, by] = at([BOARD.x + BOARD.w / 2, BOARD.up + BOARD.h / 2, BOARD.z + 0.3]);

function Board() {
  const post = (x: number) => block([x, 0, BOARD.z], 0.3, BOARD.up + 0.4, 0.3);
  const [front, side, top] = block([BOARD.x, BOARD.up, BOARD.z], BOARD.w, BOARD.h, 0.3);
  return (
    <>
      {[post(BOARD.x + 0.5), post(BOARD.x + BOARD.w - 0.8)].map(([a, b], i) => (
        <g key={i}>
          <path d={a} fill="#c9a877" />
          <path d={b} fill="#7d5d3a" />
        </g>
      ))}
      <path d={front} fill="#f7efe0" />
      <path d={side} fill="#a98a57" />
      <path d={top} fill="#fffaf0" />
      <text
        transform={`matrix(${f(COS * 10)} ${f(-SIN * Math.sin(pitch) * 10)} 0 9.4 ${f(bx)} ${f(by)})`}
        y="1.35"
        textAnchor="middle"
        className="empty-lot__number"
      >
        404
      </text>
    </>
  );
}

export default function EmptyLot() {
  return (
    <svg viewBox={`0 0 ${VIEW.width} ${VIEW.height}`} aria-hidden="true" className="empty-lot">
      <defs>
        {SURFACES.map((s) => (
          <Tile key={s.id} {...s} />
        ))}
      </defs>
      <path d={LAWN} fill="url(#lot-grass)" />
      <path d={PAVEMENT} fill="url(#lot-stone)" />
      <path d={FRONT_SIDE} fill="url(#lot-front)" />
      <path d={RIGHT_SIDE} fill="url(#lot-side)" />
      <path d={KERB} fill="#7f7489" />
      <path d={FOOTPRINT} className="empty-lot__plan" />
      <Stake at={STAKES[0]} />
      <Stake at={STAKES[1]} />
      {TUFTS.map((p, i) => {
        const [front, side, top] = block(p, 0.9, 0.7, 0.9);
        return (
          <g key={i}>
            <path d={front} fill="#3f5027" />
            <path d={side} fill="#24301a" />
            <path d={top} fill="#6b7d45" />
          </g>
        );
      })}
      <path d={GHOST} className="empty-lot__house" />
      <path d={STRING} className="empty-lot__string" />
      <Stake at={STAKES[3]} />
      <Stake at={STAKES[2]} />
      <Board />
    </svg>
  );
}
