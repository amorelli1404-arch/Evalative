// components/marketing/page/about/FloorPlan.tsx
//
// The questions Evalative answers, as the rooms of a house. A sheet of paper
// with a plan on it, and the walls stand up from the sheet: real planes in CSS
// 3D (about.css), cut from the same block as the word on the cover. What is
// planned is drawn the way architects draw it, with a dashed line and no walls.
//
// A wall is a centre line. Across it is measured in % of the house, down it in
// rem, so the rooms keep the height their text needs at every width. There are
// two plans, a wide one and a tall one; the text is there once.

import type { CSSProperties, ReactNode } from "react";
import Seen from "./Seen";

/** Lying ("h": at y from x to x) or upright ("v": at x from y to y). `free`: ends that stand in a doorway. */
interface Wall {
  way: "h" | "v";
  at: number;
  from: number;
  to: number;
  free?: "from" | "to";
  thin?: boolean;
  /** Stretches of glass, in % of this wall. */
  glass?: [number, number][];
}

const WIDE: Wall[] = [
  { way: "h", at: 0, from: 0, to: 76, glass: [[10, 32], [62, 88]] },
  { way: "v", at: 0, from: 0, to: 35, glass: [[13, 37], [67, 83]] },
  { way: "v", at: 76, from: 0, to: 35, glass: [[68, 88]] },
  { way: "h", at: 35, from: 0, to: 6, free: "to" },
  { way: "h", at: 35, from: 14.5, to: 76, free: "from", glass: [[26, 48], [66, 88]] },
  { way: "h", at: 18, from: 0, to: 8, free: "to", thin: true },
  { way: "h", at: 18, from: 17, to: 38, free: "from", thin: true },
  { way: "v", at: 38, from: 0, to: 11.5, free: "to", thin: true },
  { way: "v", at: 38, from: 16.5, to: 20.5, free: "from", thin: true },
  { way: "h", at: 20.5, from: 38, to: 59, free: "to", thin: true },
  { way: "h", at: 20.5, from: 68, to: 76, free: "from", thin: true },
  { way: "v", at: 20, from: 18, to: 24.5, free: "to", thin: true },
  { way: "v", at: 20, from: 29.5, to: 35, free: "from", thin: true },
];

const TALL: Wall[] = [
  { way: "h", at: 0, from: 0, to: 100, glass: [[16, 44], [60, 82]] },
  { way: "v", at: 0, from: 0, to: 51, glass: [[9, 20], [41, 52], [76, 88]] },
  { way: "v", at: 100, from: 0, to: 26, free: "to", glass: [[30, 52]] },
  { way: "v", at: 100, from: 31, to: 51, free: "from", glass: [[42, 70]] },
  { way: "h", at: 51, from: 0, to: 100, glass: [[20, 44], [62, 84]] },
  { way: "h", at: 17, from: 0, to: 58, free: "to", thin: true },
  { way: "h", at: 17, from: 80, to: 100, free: "from", thin: true },
  { way: "h", at: 34, from: 0, to: 14, free: "to", thin: true },
  { way: "h", at: 34, from: 36, to: 100, free: "from", thin: true },
];

const THICK = 0.875;
const THIN = 0.625;
const round = (n: number) => Math.round(n * 1000) / 1000;

function place(w: Wall) {
  const t = w.thin ? THIN : THICK;
  // Where two walls meet, both run to the outer edge of the corner.
  const before = w.free === "from" ? 0 : t / 2;
  const after = w.free === "to" ? 0 : t / 2;
  const length = round(w.to - w.from);
  if (w.way === "h") {
    return { left: `calc(${w.from}% - ${before}rem)`, width: `calc(${length}% + ${before + after}rem)`, top: `${round(w.at - t / 2)}rem`, height: `${t}rem` };
  }
  return { left: `calc(${w.at}% - ${t / 2}rem)`, width: `${t}rem`, top: `${round(w.from - before)}rem`, height: `${round(length + before + after)}rem` };
}

/** The lit windows of a wall, as seen on its face. */
function panes(w: Wall): CSSProperties {
  if (!w.glass) return {};
  const way = w.way === "h" ? "90deg" : "180deg";
  const stops = w.glass.map(([a, b]) => `transparent ${a}%, #ffd98c ${a}% ${b}%, transparent ${b}%`).join(", ");
  return { "--panes": `linear-gradient(${way}, ${stops})` } as CSSProperties;
}

function Walls({ walls, className }: { walls: Wall[]; className: string }) {
  const boxes = walls.map((w) => ({ w, box: place(w) }));
  return (
    <div className={`plan__model ${className}`} aria-hidden="true">
      <div className="plan__casts">
        {boxes.map(({ w, box }, i) => (
          <i key={i} className={`cast cast--${w.way}`} style={box} />
        ))}
      </div>
      <div className="plan__fly">
        <div className="plan__rise">
          {boxes.map(({ w, box }, i) => {
            const { left, top, width, height } = box;
            const t = w.thin ? THIN : THICK;
            return w.way === "h" ? (
              <div key={i} className="wall" style={panes(w)}>
                <i className="face face--n" style={{ left, width, top }} />
                <i className="face face--s" style={{ left, width, top: `${round(w.at + t / 2)}rem` }} />
                {w.free ? <i className={`face face--${w.free === "from" ? "w" : "e"}`} style={{ left: `${w.free === "from" ? w.from : w.to}%`, top, height }} /> : null}
              </div>
            ) : (
              <div key={i} className="wall" style={panes(w)}>
                <i className="face face--w" style={{ left, top, height }} />
                <i className="face face--e" style={{ left: `calc(${w.at}% + ${t / 2}rem)`, top, height }} />
                {w.free ? <i className={`face face--${w.free === "from" ? "n" : "s"}`} style={{ left, width, top: `${w.free === "from" ? w.from : w.to}rem` }} /> : null}
              </div>
            );
          })}
          <div className="plan__tops">
            {boxes.map(({ w, box }, i) => (
              <i key={i} className={`top top--${w.way}`} style={{ ...box, ...panes(w) }} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---- What stands in the rooms, in the architect's own signs ---------------- */

function Kitchen() {
  return (
    <svg className="room__sign" viewBox="0 0 300 70" aria-hidden="true">
      <path d="M1 1H299V51H1z" />
      <path d="M8 8h46v36H8zM31 8v36M12 26h4M50 26h-4" />
      <rect x="78" y="10" width="62" height="32" rx="5" />
      <path d="M109 10v32M109 1v14" />
      <circle cx="94" cy="28" r="2.5" />
      <circle cx="125" cy="28" r="2.5" />
      <path d="M170 1v50M232 1v50" />
      <circle cx="186" cy="16" r="8" />
      <circle cx="215" cy="16" r="8" />
      <circle cx="186" cy="37" r="6" />
      <circle cx="215" cy="37" r="6" />
      <path d="M240 8h51v36h-51zM240 8l51 36M291 8l-51 36" strokeDasharray="5 4" />
    </svg>
  );
}

function Sofa() {
  return (
    <svg className="room__sign" viewBox="0 0 220 104" aria-hidden="true">
      <path d="M14 40H206V103H14z" strokeDasharray="2 4" />
      <rect x="36" y="4" width="148" height="46" rx="7" />
      <path d="M46 16h128v34M46 16v34M110 16v34" />
      <rect x="76" y="66" width="68" height="26" rx="13" />
      <circle cx="18" cy="16" r="12" />
      <circle cx="18" cy="16" r="4" />
      <path d="M194 62l22 6-6 24-22-6z" />
    </svg>
  );
}

/** Three moving boxes, still closed. */
function Boxes() {
  return (
    <svg className="room__sign" viewBox="0 0 176 130" aria-hidden="true">
      <path d="M8 18l62-10 9 58-62 10zM39 13l9 58M43 15l9 57" />
      <path d="M96 38l56 8-8 54-56-8zM92 64l56 8M91 69l56 8" />
      <path d="M22 88h40v34H22zM22 103h40M22 107h40" />
    </svg>
  );
}

function Stairs() {
  return (
    <svg className="plan__stairs" viewBox="0 0 72 120" aria-hidden="true">
      <path d="M1 1H71V119H1z" />
      <path d={Array.from({ length: 9 }, (_, i) => `M1 ${13 + i * 12}H71`).join("")} />
      <path d="M36 112V22M29 32l7-10 7 10" />
    </svg>
  );
}

export interface PlanRoom {
  question: string;
  answer: string;
}

const SIGNS: ReactNode[] = [<Kitchen key="k" />, <Sofa key="s" />, <Boxes key="b" />];

export default function FloorPlan({ rooms, planned }: { rooms: PlanRoom[]; planned: string }) {
  return (
    <Seen share={0.25} className="plan-scene">
      <div className="paper plan" data-tilt="2.5" data-lit="">
        <Site />
        <div className="plan__house">
          <span className="plan__floor" aria-hidden="true" />
          <span className="plan__sun plan__sun--1" aria-hidden="true" />
          <span className="plan__sun plan__sun--2" aria-hidden="true" />
          <Stairs />
          <Walls walls={WIDE} className="plan__model--wide" />
          <Walls walls={TALL} className="plan__model--tall" />
          <ul className="plan__rooms">
            {rooms.map((r, i) => (
              <li key={r.question} className={`room room--${i + 1}`}>
                <h3>{r.question}</h3>
                <p>{r.answer}</p>
                {SIGNS[i]}
              </li>
            ))}
          </ul>
          <p className="plan__later">{planned}</p>
        </div>
      </div>
    </Seen>
  );
}

/** Around the house: its boundary, the path to the door and two trees, drawn only. */
function Site() {
  return (
    <div className="plan__site" aria-hidden="true">
      <i className="plan__path" />
      <Tree className="plan__tree plan__tree--1" />
      <Tree className="plan__tree plan__tree--2" />
    </div>
  );
}

const SPOKES = Array.from({ length: 13 }, (_, i) => {
  const a = (i / 13) * Math.PI * 2;
  const r = i % 2 ? 40 : 47;
  return `M50 50L${round(50 + Math.cos(a) * r)} ${round(50 + Math.sin(a) * r)}`;
}).join("");

function Tree({ className }: { className: string }) {
  return (
    <svg className={className} viewBox="0 0 100 100">
      <path d={SPOKES} />
      <path d="M50 3c9 0 11 5 18 8s15 4 19 12 1 13 5 20 5 12 1 20-10 9-15 16-9 14-18 15-12-3-20-3-14 0-20-7-5-13-10-20-9-12-7-20 7-10 11-17S20 13 28 10s13-7 22-7z" />
    </svg>
  );
}
