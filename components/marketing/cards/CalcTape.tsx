"use client";

// components/marketing/cards/CalcTape.tsx
//
// The working, on paper: the adding machine prints the lines behind the
// figure (lib/calcTape.ts). The list is complete in the server's HTML; with
// motion the strip feeds out of the brass slot once, a line at a time, when
// it comes into view, and again when the decision changes.

import { useEffect, useRef, type CSSProperties } from "react";
import type { TapeLine } from "../../../lib/calcTape";
import { useSeen } from "./useSeen";

const SAYS: Record<TapeLine["op"], string> = { "": "", "+": "plus ", "−": "minus ", "×": "times ", "÷": "divided by ", "=": "equals " };

export interface CalcTapeProps {
  /** Changes with the decision: the tape is torn off and printed again. */
  id: string;
  title: string;
  lines: TapeLine[];
  /** Printed at the foot. */
  note: string;
  className?: string;
}

export default function CalcTape({ id, title, lines, note, className = "" }: CalcTapeProps) {
  const ref = useRef<HTMLDivElement>(null);
  const first = useRef(id);
  useSeen(ref, 0.3);

  useEffect(() => {
    if (first.current === id) return;
    first.current = id;
    const strip = ref.current?.querySelector<HTMLElement>(".tape__strip");
    if (!strip?.animate || !document.documentElement.classList.contains("motion-ok") || ref.current?.dataset.seen === undefined) return;
    strip.getAnimations().forEach((a) => a.cancel());
    strip.animate([{ transform: "translateY(-101%)" }, { transform: "none" }], { duration: 120 * (lines.length + 3), easing: `steps(${lines.length + 3}, end)` });
  }, [id, lines.length]);

  return (
    <div ref={ref} className={`tape ${className}`} style={{ "--rows": lines.length + 3 } as CSSProperties}>
      <div className="tape__slot" aria-hidden="true" />
      <div className="tape__window">
        <div className="tape__strip">
          <h4 className="tape__title">{title}</h4>
          <ol>
            {lines.map((l, i) => (
              <li key={`${id}-${i}`} data-strong={l.strong || undefined}>
                <span className="tape__label">{l.label}</span>
                <span className="tape__figure">
                  {l.op ? <span className="sr-only">{SAYS[l.op]}</span> : null}
                  {l.figure}
                </span>
                <span className="tape__op" aria-hidden="true">
                  {l.op}
                </span>
              </li>
            ))}
          </ol>
          <p className="tape__note">{note}</p>
        </div>
      </div>
    </div>
  );
}
