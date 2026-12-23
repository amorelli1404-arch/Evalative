"use client";

// components/marketing/flight/HeatButton.tsx
//
// The large button that starts the 3D flight. Inside it lies a heat map
// (heat.ts): it warms up where the pointer passes and cools again. The whole
// button leans towards the pointer (data-magnet, light/layer.ts), its words a
// little further.
//
// A plain link: it works before the scripts arrive and without them. With
// reduced motion, the failsafe or no JS the colours stand still (flight.css).

import { useEffect, useRef } from "react";
import { useMotionOK } from "../motion/useMotionOK";
import { startHeat } from "./heat";
import "./flight.css";

export default function HeatButton({ href, label }: { href: string; label: string }) {
  const button = useRef<HTMLAnchorElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const moves = useMotionOK();

  useEffect(() => {
    if (!moves || !button.current || !canvas.current) return;
    return startHeat(canvas.current, button.current);
  }, [moves]);

  return (
    // Plain <a>: the flight is a static page of its own (hard navigation).
    <a ref={button} href={href} className="heat" data-magnet="22" data-reach="150" data-moves={moves ? "" : undefined}>
      <span aria-hidden="true" className="heat__glow" />
      <span aria-hidden="true" className="heat__map">
        <canvas ref={canvas} width={8} height={8} />
      </span>
      <span data-magnet-label="" className="heat__label">
        {label}
      </span>
    </a>
  );
}
