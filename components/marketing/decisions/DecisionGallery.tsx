"use client";

// components/marketing/decisions/DecisionGallery.tsx
//
// The four decisions as four photographs side by side (stacked on phones and
// tablets). One is open: wide, its question large, with one line about the
// answer and the gold button that starts the question. Pressing another one
// opens that instead; pointing at it does not.
//
//   <ul>
//     <li data-decision-row="sell">      the photo in its full size; only a part of it shows while it is narrow
//       <h3><button aria-expanded>       the question; the whole photo can be pressed
//       <div>                            the line and the button, of the open one only
//
// Refinancing is answered in the dashboard: its photo stays narrow and holds one
// link, straight to that page.
//
// Nothing is laid out again while one opens: every photo has the size it has
// when open, and the row moves by transform and clip-path (decisions.css).

import Image from "next/image";
import { useEffect, useRef, type CSSProperties, type HTMLAttributes, type MouseEvent } from "react";
import DashboardLink from "../DashboardLink";
import { useSeen } from "../cards/useSeen";
import { PHOTOS } from "../chapters/photos";
import { holdPlaces, inStep, setOutTogether, type Places } from "../motion/inStep";
import { buttonProps } from "../ui";
import { DECISIONS, demoHref, type Goal } from "./decisions";

// Every photo is drawn 3:2 over the full height of its place, or over the width of a phone.
const SIZES = "(min-width: 1024px) max(660px, min(1110px, 93vh)), max(480px, 100vw)";

const movingParts = (row: Element | null) => Array.from(row?.querySelectorAll<HTMLElement>(".choice, .choice__words, .choice__question, .choice__away") ?? []);

const movesOf = (parts: HTMLElement[]) => parts.flatMap((el) => el.getAnimations?.() ?? []).filter((a) => /^(clip-path|transform)$/.test((a as CSSTransition).transitionProperty));

export interface DecisionGalleryProps {
  open: Goal;
  onOpen: (goal: Goal) => void;
  /** The gold button of the open one. */
  onStart: (e: MouseEvent<HTMLAnchorElement>, goal: Goal) => void;
  /** The sample has taken its place: it keeps its room, unseen. */
  away: boolean;
}

export default function DecisionGallery({ open, onOpen, onStart, away }: DecisionGalleryProps) {
  const ref = useRef<HTMLUListElement>(null);
  /** Where the photos stood when another one was pressed on the way. */
  const pressed = useRef<Places | null>(null);
  useSeen(ref, 0.25);
  const openAt = DECISIONS.findIndex((d) => d.goal === open);
  // The photos' windows (clip-path), their places and their words (transform) move as one, also when another photo is
  // pressed on the way. (Before the first paint: a press sets state, and React runs the effects of a press at once.)
  useEffect(() => {
    const moves = movesOf(movingParts(ref.current));
    if (pressed.current) setOutTogether(moves, pressed.current);
    pressed.current = null;
    inStep(moves);
  }, [openAt]);
  const press = (goal: Goal) => {
    if (goal !== open) {
      const parts = movingParts(ref.current);
      const moves = movesOf(parts);
      if (moves.length) pressed.current = holdPlaces(parts, moves);
    }
    onOpen(goal);
  };
  const gold = buttonProps("gold", "choice__go");
  // React 18 passes `inert` on only as a plain attribute, and its types do not know it.
  const asleep = (away ? { inert: "" } : {}) as HTMLAttributes<HTMLDivElement>;
  return (
    <div className="choices" data-away={away || undefined} {...asleep}>
      <ul ref={ref} aria-labelledby="decisions-title" className="choices__row">
        {DECISIONS.map((d, i) => {
          const isOpen = i === openAt;
          const words = (
            <span className="choice__words">
              <span className="choice__question">
                <span>{d.question[0]} </span>
                <span>{d.question[1]}</span>
              </span>
            </span>
          );
          return (
            <li
              key={d.id}
              data-decision-row={d.id}
              data-open={isOpen || undefined}
              className="choice"
              style={{ "--i": i, "--after": i > openAt ? 1 : 0, "--fx": d.focus[0], "--fy": d.focus[1] } as CSSProperties}
            >
              <span data-photo={d.photo} className="choice__photo">
                <Image src={PHOTOS[d.photo].src} alt="" fill quality={60} sizes={SIZES} style={{ objectFit: "cover", objectPosition: d.position }} />
              </span>
              {d.goal ? (
                <>
                  <h3>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={`decision-${d.id}`}
                      aria-disabled={isOpen || undefined}
                      onClick={() => press(d.goal as Goal)}
                      className="choice__open"
                    >
                      {words}
                    </button>
                  </h3>
                  <div id={`decision-${d.id}`} className="choice__more">
                    <p>{d.gets}</p>
                    <a href={demoHref(d.goal)} data-decision-goal={d.goal} onClick={(e) => onStart(e, d.goal as Goal)} className={gold.className} style={gold.style}>
                      <span>
                        See the answer<span className="sr-only">: {d.question.join(" ")}</span>
                      </span>
                    </a>
                  </div>
                </>
              ) : (
                <>
                  <h3>{words}</h3>
                  <div className="choice__away">
                    {d.href ? (
                      <DashboardLink href={d.href} className="text-link">
                        See it in the dashboard<span className="sr-only">: {d.gets}</span>
                      </DashboardLink>
                    ) : null}
                  </div>
                </>
              )}
            </li>
          );
        })}
      </ul>
      <p className="choices__note">Illustrative photos. The answers here are for one sample home. Use your own numbers in the dashboard.</p>
    </div>
  );
}
