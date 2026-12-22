// components/marketing/cards/Dial.tsx
//
// The confidence score on a brass gauge. The needle is on its true value in
// the server's HTML; with motion it swings there once, when first seen
// (cards.css, [data-seen] set by useSeen).

import type { CSSProperties } from "react";

const SWEEP = 135; // degrees either side of the top
const angle = (v: number) => -SWEEP + (v / 100) * SWEEP * 2;
const at = (deg: number, r: number) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return `${(60 + Math.cos(a) * r).toFixed(2)} ${(60 + Math.sin(a) * r).toFixed(2)}`;
};
const TICKS = Array.from({ length: 41 }, (_, i) => {
  const long = i % 10 === 0;
  const mid = i % 5 === 0;
  return { d: `M${at(angle(i * 2.5), 43)}L${at(angle(i * 2.5), long ? 35.5 : mid ? 37.5 : 39.5)}`, long };
});

export default function Dial({ value, className = "" }: { value: number; className?: string }) {
  return (
    <div className={`dial ${className}`} role="img" aria-label={`Sample confidence: ${value} out of 100`} style={{ "--needle": `${angle(value)}deg` } as CSSProperties}>
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <defs>
          <linearGradient id="dial-rim" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#fff0bf" />
            <stop offset=".28" stopColor="#c89b3c" />
            <stop offset=".55" stopColor="#7a5519" />
            <stop offset=".78" stopColor="#d9b45a" />
            <stop offset="1" stopColor="#6f4b14" />
          </linearGradient>
          <radialGradient id="dial-face" cx=".42" cy=".34" r=".8">
            <stop offset="0" stopColor="#fffaf0" />
            <stop offset=".7" stopColor="#f2e4c6" />
            <stop offset="1" stopColor="#d9c08e" />
          </radialGradient>
          <radialGradient id="dial-cap" cx=".36" cy=".3" r=".8">
            <stop offset="0" stopColor="#fff0bf" />
            <stop offset=".5" stopColor="#b8892f" />
            <stop offset="1" stopColor="#5f4412" />
          </radialGradient>
        </defs>
        <circle cx="60" cy="60" r="59" fill="url(#dial-rim)" />
        <circle cx="60" cy="60" r="52.5" fill="#3b260f" />
        <circle cx="60" cy="60.8" r="51.4" fill="url(#dial-face)" />
        <path d={`M${at(-SWEEP, 46.5)}A46.5 46.5 0 1 1 ${at(SWEEP, 46.5)}`} fill="none" stroke="#e3d0a4" strokeWidth="3.4" strokeLinecap="round" />
        <path d={`M${at(-SWEEP, 46.5)}A46.5 46.5 0 ${angle(value) + SWEEP > 180 ? 1 : 0} 1 ${at(angle(value), 46.5)}`} fill="none" stroke="#b8892f" strokeWidth="3.4" strokeLinecap="round" />
        {TICKS.map((t, i) => (
          <path key={i} d={t.d} stroke="#3b260f" strokeWidth={t.long ? 1.5 : 0.7} strokeLinecap="round" />
        ))}
        <g fill="currentColor" color="#2a1a0a" fontFamily="var(--font-montserrat)" fontWeight="600" fontSize="7.5" textAnchor="middle">
          <text x="39" y="87">0</text>
          <text x="60" y="34.5">50</text>
          <text x="78" y="87">100</text>
        </g>
        <g className="dial__needle-shadow">
          <path d="M58.8 72 59.5 24h1l.7 48z" fill="#3b260f" opacity=".26" />
        </g>
        <g className="dial__needle">
          <path d="M57.9 73 59.4 20h1.2l1.5 53z" fill="#1f1610" />
          <path d="M59.2 40 59.6 20h.8l.4 20z" fill="#c4521b" />
        </g>
        <circle cx="60" cy="60" r="6" fill="url(#dial-cap)" stroke="#5f4412" strokeWidth=".5" />
        <ellipse cx="46" cy="28" rx="34" ry="17" fill="#fff" opacity=".2" transform="rotate(-28 46 28)" />
      </svg>
    </div>
  );
}
