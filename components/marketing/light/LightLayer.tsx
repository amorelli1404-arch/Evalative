"use client";

// components/marketing/light/LightLayer.tsx
//
// The visitor's light as one sees it: a warm pool on the page and a thin ring
// that follows the pointer and opens over things one can press. The pointer
// itself stays the system's own: it never lags and never disappears. Also
// starts the rest of the light (layer.ts) and smooth scrolling (scroll.ts).

import { useEffect, useRef } from "react";
import { calm, finePointer, onHand } from "./hand";

const PRESSABLE = "a[href], button:not(:disabled), summary, label, select, [role='tab'], [role='button']";
const WRITING = "input:not([type='radio'], [type='checkbox'], [type='range']), textarea, [contenteditable='true']";

export default function LightLayer() {
  const pool = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (calm() || !finePointer()) return;
    const [p, r] = [pool.current, ring.current];
    if (!p || !r) return;
    let size = 1;
    let wanted = 1;
    let state = "";
    let stopLayer = () => {};
    let stopScroll = () => {};
    let gone = false;
    void import("./layer").then((m) => !gone && (stopLayer = m.startLightLayer()));
    void import("./scroll").then((m) => !gone && (stopScroll = m.startSmoothScroll()));

    const over = (e: PointerEvent) => {
      const t = e.target as Element | null;
      if (!t?.closest || e.pointerType === "touch") return;
      const next = t.closest(WRITING) ? "write" : t.closest(PRESSABLE) ? "press" : "";
      wanted = next === "press" ? 1.45 : next === "write" ? 0 : 1;
      if (next !== state) r.dataset.state = state = next;
    };
    document.addEventListener("pointerover", over, { passive: true });
    const off = onHand((hand) => {
      size += (wanted - size) * (1 - Math.exp(-hand.dt * 14));
      const at = `translate3d(${hand.x.toFixed(1)}px, ${hand.y.toFixed(1)}px, 0)`;
      p.style.transform = at;
      p.style.opacity = hand.on.toFixed(3);
      r.style.transform = `${at} scale(${size.toFixed(3)})`;
      r.style.opacity = hand.on.toFixed(3);
      return Math.abs(wanted - size) > 0.004;
    });
    return () => {
      gone = true;
      off();
      stopLayer();
      stopScroll();
      document.removeEventListener("pointerover", over);
    };
  }, []);

  return (
    <div className="hand-light no-print" aria-hidden="true">
      <div ref={pool} className="hand-light__pool" />
      <div ref={ring} className="hand-light__ring" />
    </div>
  );
}
