"use client";

// components/marketing/numbers/DrumNumber.tsx
//
// Every figure the formulas give stands on the drums of an adding machine:
// ivory rings in a brass frame, ten faces each. When it comes into view (or
// changes) each drum turns to its digit, the last one first, as in a real
// counter. Between two figures the drums only turn: no false number is ever
// held. The true figure is in the page as text from the start; the drums are
// decoration on top of it.
//
//   <DrumNumber value="+$48,171" />            turns once when first seen
//   <DrumNumber value={…} play={false} />      stands still (plan prices)

import { useEffect, useRef, useState, type CSSProperties } from "react";
import "./numbers.css";

const FACES = "0123456789".split("");

/** The digit lies on top of its neighbours also where depth is not drawn (print, browsers without 3D): never a false figure. */
const above = (digit: number, n: number) => {
  const apart = Math.abs(digit - n);
  return 5 - Math.min(apart, 10 - apart);
};

export interface DrumNumberProps {
  /** The figure as it is written: "+$48,171", "84%". Digits get drums, the rest is engraved. */
  value: string;
  /** Read out instead of the bare figure, e.g. "about $48,171 ahead". */
  label?: string;
  play?: boolean;
  className?: string;
  style?: CSSProperties;
}

export default function DrumNumber({ value, label, play = true, className = "", style }: DrumNumberProps) {
  const ref = useRef<HTMLSpanElement>(null);
  // Full turns each drum has made: a change always turns forwards.
  const [turns, setTurns] = useState(0);
  const [ready, setReady] = useState(false);
  const before = useRef(value);

  useEffect(() => {
    const el = ref.current;
    if (!play || !el || !document.documentElement.classList.contains("motion-ok") || !("IntersectionObserver" in window)) return;
    const seen = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        seen.disconnect();
        setReady(true);
        requestAnimationFrame(() => requestAnimationFrame(() => setTurns((t) => t + 1)));
      },
      { threshold: 0.6 },
    );
    seen.observe(el);
    return () => seen.disconnect();
  }, [play]);

  useEffect(() => {
    if (before.current === value) return;
    before.current = value;
    if (ready) setTurns((t) => t + 1);
  }, [value, ready]);

  const digits = value.replace(/\D/g, "").length;
  let place = 0;
  return (
    <span ref={ref} className={`drums ${className}`} style={style} data-ready={ready || undefined} data-figure={value}>
      <span className="sr-only">{label ?? value}</span>
      <span aria-hidden="true" className="drums__frame">
        {Array.from(value).map((ch, i) => {
          if (!/\d/.test(ch)) return <span key={`${i}-${ch}`} className={ch === "\u2014" ? "drums__none" : /[$%+\-−]/.test(ch) ? "drums__sign" : "drums__mark"}>{ch}</span>;
          const fromRight = digits - 1 - place++;
          return (
            <span key={`d${i}`} className="drums__window">
              <span className="drums__drum" style={{ "--at": Number(ch) + turns * 10, "--wait": `${fromRight * 70}ms`, "--time": `${900 + fromRight * 130}ms` } as CSSProperties}>
                {FACES.map((f, n) => (
                  <span key={f} className="drums__face" style={{ "--n": n, zIndex: above(Number(ch), n) } as CSSProperties}>
                    {f}
                  </span>
                ))}
              </span>
            </span>
          );
        })}
      </span>
    </span>
  );
}
