// components/dashboard/VerdictDial.tsx
//
// The brass gauge of the homepage's sample card (marketing/cards/Dial.tsx),
// with the scale this score is read on: Avoid, Hold and Buy take the room on
// the face that their thresholds give them (ASSESSMENT_THRESHOLDS), so one
// sees how far the needle is from the next verdict. It stands still: the
// figure is a result, not an event.

import { ASSESSMENT_THRESHOLDS } from "../../lib/workspaceAnalytics";
import { FONT_FAMILY, SHEET } from "./theme";

const SWEEP = 135; // degrees either side of the top
const angle = (v: number) => -SWEEP + (v / 100) * SWEEP * 2;
const at = (deg: number, r: number) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return `${(100 + Math.cos(a) * r).toFixed(2)} ${(100 + Math.sin(a) * r).toFixed(2)}`;
};
const arc = (from: number, to: number, r: number) => `M${at(from, r)}A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${at(to, r)}`;

const { hold: HOLD, buy: BUY } = ASSESSMENT_THRESHOLDS;
const GAP = 1.6; // degrees of paper between two zones
const ZONES = [
  { id: "avoid", name: "Avoid", from: 0, to: HOLD, fill: "#c0633f" },
  { id: "hold", name: "Hold", from: HOLD, to: BUY, fill: "#cf9435" },
  { id: "buy", name: "Buy", from: BUY, to: 100, fill: "#4f927c" },
].map((z, i) => ({ ...z, a: angle(z.from) + (i > 0 ? GAP : 0), b: angle(z.to) - (i < 2 ? GAP : 0) }));
const TICKS = Array.from({ length: 21 }, (_, i) => i * 5);

export default function VerdictDial({ score, className = "" }: { score: number; className?: string }) {
  return (
    <div
      className={`ws-dial ${className}`}
      role="img"
      aria-label={`Score ${score} out of 100. Below ${HOLD} reads as Avoid, ${HOLD} to ${BUY - 1} as Hold, ${BUY} and more as Buy.`}
    >
      <svg viewBox="0 0 200 200" aria-hidden="true">
        <defs>
          <linearGradient id="ws-dial-rim" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#fff0bf" />
            <stop offset=".28" stopColor="#c89b3c" />
            <stop offset=".55" stopColor="#7a5519" />
            <stop offset=".78" stopColor="#d9b45a" />
            <stop offset="1" stopColor="#6f4b14" />
          </linearGradient>
          <radialGradient id="ws-dial-face" cx=".42" cy=".34" r=".8">
            <stop offset="0" stopColor="#fffaf0" />
            <stop offset=".72" stopColor="#f6ead0" />
            <stop offset="1" stopColor="#e3cfa2" />
          </radialGradient>
          <radialGradient id="ws-dial-cap" cx=".36" cy=".3" r=".8">
            <stop offset="0" stopColor="#fff0bf" />
            <stop offset=".5" stopColor="#b8892f" />
            <stop offset="1" stopColor="#5f4412" />
          </radialGradient>
          {ZONES.map((z) => (
            <path key={z.id} id={`ws-dial-${z.id}`} d={arc(z.a, z.b, 57)} />
          ))}
        </defs>
        <circle cx="100" cy="100" r="99" fill="url(#ws-dial-rim)" />
        <circle cx="100" cy="100" r="91" fill="#3b260f" />
        <circle cx="100" cy="101" r="89.5" fill="url(#ws-dial-face)" />
        {ZONES.map((z) => (
          <path key={z.id} d={arc(z.a, z.b, 80)} fill="none" stroke={z.fill} strokeWidth="7" />
        ))}
        {TICKS.map((t) => (
          <path key={t} d={`M${at(angle(t), 74.5)}L${at(angle(t), t === HOLD || t === BUY || t % 100 === 0 ? 66.5 : 71)}`} stroke="#3b260f" strokeWidth={t === HOLD || t === BUY || t % 100 === 0 ? 1.8 : 0.9} strokeLinecap="round" />
        ))}
        <g fill={SHEET.ink} fontFamily={FONT_FAMILY.body} fontWeight="600" fontSize="12.5" textAnchor="middle">
          {ZONES.map((z) => (
            <text key={z.id}>
              <textPath href={`#ws-dial-${z.id}`} startOffset="50%">
                {z.name}
              </textPath>
            </text>
          ))}
        </g>
        <g transform={`rotate(${angle(score).toFixed(2)} 100 100)`}>
          <path d="M98 124 99.2 31h1.6L102 124z" fill="#3b260f" opacity=".24" transform="translate(1.6 2.6)" />
          <path d="M97.4 124 99 27h2l1.6 97z" fill="#1f1610" />
          <path d="M98.6 66 99 27h2l.4 39z" fill="#c4521b" />
        </g>
        <circle cx="100" cy="100" r="8.5" fill="url(#ws-dial-cap)" stroke="#5f4412" strokeWidth=".7" />
        <text x="100" y="163" textAnchor="middle" fontFamily={FONT_FAMILY.display} fontWeight="700" fontSize="34" fill={SHEET.ink}>
          {score}
        </text>
        <text x="100" y="178.5" textAnchor="middle" fontFamily={FONT_FAMILY.body} fontWeight="600" fontSize="11.8" fill={SHEET.inkMuted}>
          of 100
        </text>
        <ellipse cx="78" cy="46" rx="52" ry="24" fill="#fff" opacity=".16" transform="rotate(-28 78 46)" />
      </svg>
    </div>
  );
}
