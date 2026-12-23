"use client";

// components/marketing/tours/RoomSlides.tsx
//
// The three rooms of the demo flight as a slide show: one large picture in the
// middle, its neighbours darker at the edges.
//
// One number places everything: the slide in the middle (a fraction while a
// finger holds it). Every transform comes from it, so the pictures, the slower
// photo inside each of them, how dark it is and the gold line always belong
// together, and a second press simply turns around from wherever the pictures
// are. tours.css does the sums for the first picture (--pos), before there is
// a script; from the first move on, place() writes them to the parts that move.
//
// - Buttons, arrow keys while the focus is inside, a finger or the mouse. No
//   autoplay, and never the wheel.
// - Without JS (no data-ready) the pictures are a plain row to scroll, each
//   with its own caption.
// - Reduced motion: the row does not follow the hand; the picture changes at
//   once when it lets go.
//
// In the film's static mode (no film: reduced motion, Save-Data, no JS) this
// is what stands in for it, hence the class cinema-static.

import Image from "next/image";
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { STILLS, TOUR_COPY, formatUSD, type TourStill } from "../chapters/tourData";

const LAST = STILLS.length - 1;
/** The room in the middle has a neighbour on both sides. */
const FIRST = 1;

/** px a pointer moves sideways before it holds the pictures. */
const HOLD_FROM = 8;
/** Share of a slide, or px per ms, that is enough to turn to the next one. */
const TURN_SHARE = 0.18;
const TURN_SPEED = 0.35;
/** How far the row still follows beyond its ends. */
const END_GIVE = 0.28;

const slideName = (i: number) => `${i + 1} of ${STILLS.length}: ${STILLS[i].room}`;
/** The price never stands alone on a second line. */
const priced = (still: TourStill) => `${still.tag.item}, demo\u00a0price\u00a0${formatUSD(still.tag.value)}`;
const within = (i: number) => Math.min(LAST, Math.max(0, i));

interface Hold {
  id: number;
  held: boolean;
  /** Where the pointer and the row were when the hold began. */
  startX: number;
  startPos: number;
  step: number;
  pos: number;
  /** Reduced motion: the row stays where it is until the pointer lets go. */
  calm: boolean;
  /** Last reading, for the speed. */
  x: number;
  t: number;
  speed: number;
}

export default function RoomSlides() {
  const [at, setAt] = useState(FIRST);
  const [ready, setReady] = useState(false);
  const [said, setSaid] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const slideRefs = useRef<(HTMLDivElement | null)[]>([]);
  const photoRefs = useRef<(HTMLDivElement | null)[]>([]);
  const lineRef = useRef<HTMLSpanElement>(null);
  const holdRef = useRef<Hold | null>(null);

  useEffect(() => setReady(true), []);

  /** The sums of tours.css. Moving --pos instead would restyle every text and button in here with each move of the hand. */
  const place = (pos: number) => {
    slideRefs.current.forEach((slide, i) => {
      const photo = photoRefs.current[i];
      if (!slide || !photo) return;
      const o = i - pos;
      slide.style.transform = `translate3d(calc(${o} * (100% + var(--gap))), 0, 0)`;
      photo.style.transform = `translate3d(calc(${-o} * var(--drift) * var(--w)), 0, 0)`;
      photo.style.opacity = String(Math.max(0.38, 1 - Math.abs(o) * 0.62));
    });
    if (lineRef.current) lineRef.current.style.transform = `scaleX(${(pos + 1) / STILLS.length})`;
  };

  /** The row as it stands on screen now, also halfway through a slide. */
  const measure = () => {
    const [a, b] = slideRefs.current.map((el) => el?.getBoundingClientRect());
    const root = rootRef.current?.getBoundingClientRect();
    if (!a || !b || !root) return { step: 1, pos: at };
    const step = b.left - a.left;
    return { step, pos: (root.left + root.width / 2 - a.left - a.width / 2) / step };
  };

  const go = (to: number, how: "press" | "swipe" = "press") => {
    const next = within(to);
    // Pressed again while the row still moves, it goes on at once, as out of the hand: the press's own curve
    // starts from a standstill, and the row would stop for a moment.
    const moving = how === "press" && Boolean(slideRefs.current[0]?.getAnimations?.().length);
    rootRef.current?.setAttribute("data-how", moving ? "swipe" : how);
    place(next);
    if (next === at) return;
    setAt(next);
    setSaid(`${slideName(next)}. ${priced(STILLS[next])}`);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    go(at + (e.key === "ArrowRight" ? 1 : -1));
  };

  const onPointerDown = (e: PointerEvent) => {
    if (!ready || !e.isPrimary || (e.pointerType === "mouse" && e.button !== 0)) return;
    holdRef.current = { id: e.pointerId, held: false, startX: e.clientX, startPos: at, step: 1, pos: at, calm: false, x: e.clientX, t: e.timeStamp, speed: 0 };
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const hold = holdRef.current;
    if (!hold || hold.id !== e.pointerId) return;
    if (e.pointerType === "mouse" && !e.buttons) {
      holdRef.current = null; // let go outside the pictures
      return;
    }
    if (!hold.held) {
      if (Math.abs(e.clientX - hold.startX) < HOLD_FROM) return;
      const { step, pos } = measure();
      const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      Object.assign(hold, { held: true, startX: e.clientX, startPos: pos, step, pos, calm });
      e.currentTarget.setPointerCapture(e.pointerId);
      rootRef.current?.setAttribute("data-held", "");
    }
    const dt = Math.max(1, e.timeStamp - hold.t);
    hold.speed = hold.speed * 0.4 + ((e.clientX - hold.x) / dt) * 0.6;
    hold.x = e.clientX;
    hold.t = e.timeStamp;
    let pos = hold.startPos - (e.clientX - hold.startX) / hold.step;
    if (pos < 0) pos *= END_GIVE;
    if (pos > LAST) pos = LAST + (pos - LAST) * END_GIVE;
    hold.pos = pos;
    if (!hold.calm) place(pos);
  };

  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    const hold = holdRef.current;
    if (!hold || hold.id !== e.pointerId) return;
    holdRef.current = null;
    if (!hold.held) {
      // A press on a neighbour brings it into the middle.
      const box = slideRefs.current[at]?.getBoundingClientRect();
      if (e.type === "pointerup" && box && e.clientX < box.left) go(at - 1);
      else if (e.type === "pointerup" && box && e.clientX > box.right) go(at + 1);
      return;
    }
    rootRef.current?.removeAttribute("data-held");
    if (e.type !== "pointerup") return go(at, "swipe");
    const speed = e.timeStamp - hold.t < 90 ? hold.speed : 0;
    // The pointer goes against the row: onwards when the two have opposite signs.
    const moved = hold.pos - at;
    const onwards = speed * moved <= 0;
    const flicked = Math.abs(speed) > TURN_SPEED;
    let to = Math.round(hold.pos);
    if (flicked && !onwards) to = at;
    else if (to === at && onwards && (flicked || Math.abs(moved) > TURN_SHARE)) to = at + Math.sign(moved);
    go(to, "swipe");
  };

  return (
    <div
      ref={rootRef}
      className="rooms cinema-static"
      role="group"
      aria-roledescription="carousel"
      aria-label={TOUR_COPY.stills}
      data-ready={ready ? "" : undefined}
      style={{ "--pos": FIRST, "--count": STILLS.length } as CSSProperties}
      onKeyDown={onKeyDown}
    >
      <div
        className="rooms__stage"
        // Without JS this is a row one scrolls: the keyboard needs a way in.
        tabIndex={ready ? undefined : 0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        {STILLS.map((still, i) => (
          <div
            key={still.id}
            ref={(el) => {
              slideRefs.current[i] = el;
            }}
            className="rooms__slide"
            role="group"
            aria-roledescription="slide"
            aria-label={slideName(i)}
            style={{ "--i": i } as CSSProperties}
            // React 18 drops a boolean `inert`: as a string it reaches the page.
            {...(ready && i !== at ? ({ inert: "" } as object) : {})}
          >
            <figure>
              <div className="rooms__frame">
                <div
                  ref={(el) => {
                    photoRefs.current[i] = el;
                  }}
                  className="rooms__photo"
                >
                  <Image
                    src={still.src}
                    alt={still.alt}
                    fill
                    sizes="(max-width: 640px) 180vw, (max-aspect-ratio: 1/1) 145vw, 80vw"
                    quality={70}
                    draggable={false}
                    style={{ objectFit: "cover", objectPosition: still.focus }}
                  />
                </div>
              </div>
              <figcaption>
                <span className="rooms__name">{still.room}</span>
                <span className="rooms__item">{priced(still)}</span>
              </figcaption>
            </figure>
          </div>
        ))}
      </div>

      <div className="rooms__bar">
        <div className="rooms__names" aria-hidden="true">
          {STILLS.map((still, i) => (
            <p key={still.id} data-on={i === at}>
              <span className="rooms__name">{still.room}</span>
              <span className="rooms__item">{priced(still)}</span>
            </p>
          ))}
        </div>
        <p className="rooms__count" aria-hidden="true">
          {at + 1} / {STILLS.length}
        </p>
        <div className="rooms__line" aria-hidden="true">
          <span ref={lineRef} />
        </div>
        <div className="rooms__turn">
          <Turn label="Previous room" off={at === 0} onPress={() => go(at - 1)} path="M11.5 4.5 6 10l5.5 5.5" />
          <Turn label="Next room" off={at === LAST} onPress={() => go(at + 1)} path="M8.5 4.5 14 10l-5.5 5.5" />
        </div>
      </div>
      <p className="sr-only" aria-live="polite">
        {said}
      </p>
    </div>
  );
}

/** At an end the button stays where it is and keeps the focus: aria-disabled, not disabled. */
function Turn({ label, off, onPress, path }: { label: string; off: boolean; onPress: () => void; path: string }) {
  return (
    <button type="button" className="rooms__button" data-magnet="" aria-label={label} aria-disabled={off} onClick={() => !off && onPress()}>
      <svg viewBox="0 0 20 20" aria-hidden="true">
        <path d={path} />
      </svg>
    </button>
  );
}
