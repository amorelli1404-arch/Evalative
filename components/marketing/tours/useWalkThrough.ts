"use client";

// components/marketing/tours/useWalkThrough.ts
//
// Chapter 05's 3D walk-through is closed until the visitor opens it. This
// opens and closes it, and sees to what a reader notices: where the page
// stands afterwards, and where the keyboard is.
//
//   start  the film (or, without it, the slide show) takes the place of its
//          poster; the page goes to its beginning and the focus with it
//   skip   closes the film and goes on to what follows it
//   close  the button under the film: the page gets shorter above the reader,
//          so what they are reading stays where it is; the focus goes back to
//          the button that opened the film
//
// The film is several screens long. Whenever it comes or goes, every scene
// below it is measured again at once, before anybody can scroll into one.

import { useCallback, useEffect, useRef, useState, type MouseEvent, type RefObject } from "react";
import { flushSync } from "react-dom";
import { remeasure } from "../light/clock";
import { flyTo } from "../light/scroll";
import { FILM_ID, type TourState } from "../motion/CinematicTour";
import { motionAllowed, ScrollTrigger } from "../motion/gsap";
import { isModifiedClick } from "../ProgressRail";

/** Below the fixed header, with some air. */
const UNDER_HEADER = 112; // px
const FADE = { duration: 500, easing: "ease-out" };

const jump = (top: number) => window.scrollTo({ top: Math.max(0, top), behavior: "instant" });

function measureAgain() {
  ScrollTrigger.refresh();
  remeasure();
}

/** The scripts came too late for motion: the slide show is on the page already (tours.css), and stays. */
const slidesAreShown = () =>
  !document.documentElement.classList.contains("motion-ok") && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

interface Parts {
  /** The button that opens it. */
  start: RefObject<HTMLButtonElement>;
  /** The slide show, for visits without the film. */
  slides: RefObject<HTMLElement>;
  /** What follows the film (#tours-end). */
  end: RefObject<HTMLElement>;
  /** The part of it that a reader sees first. */
  next: RefObject<HTMLElement>;
}

export function useWalkThrough({ start: startRef, slides, end, next }: Parts) {
  const [tour, setTour] = useState<TourState>({ mode: "pending", cut: "landscape" });
  const [open, setOpen] = useState(false);
  const calm = tour.mode === "static";

  useEffect(() => {
    if (slidesAreShown()) setOpen(true);
  }, []);

  const start = useCallback(() => {
    flushSync(() => setOpen(true));
    measureAgain();
    const film = document.getElementById(FILM_ID);
    const place = film ?? slides.current;
    if (!place) return;
    place.focus({ preventScroll: true });
    void flyTo(place, film ? 0 : -UNDER_HEADER);
  }, [slides]);

  const skip = useCallback(
    (event: MouseEvent<HTMLAnchorElement>) => {
      if (isModifiedClick(event) || !next.current || !end.current) return;
      event.preventDefault();
      flushSync(() => setOpen(false));
      jump(next.current.getBoundingClientRect().top + window.scrollY - UNDER_HEADER);
      measureAgain();
      end.current.focus({ preventScroll: true });
      if (motionAllowed()) end.current.animate?.([{ opacity: 0 }, { opacity: 1 }], FADE);
    },
    [end, next],
  );

  const close = useCallback(() => {
    const before = next.current?.getBoundingClientRect().top ?? 0;
    flushSync(() => setOpen(false));
    const button = startRef.current;
    if (!next.current || !button) return;
    jump(window.scrollY + next.current.getBoundingClientRect().top - before);
    measureAgain();
    button.focus({ preventScroll: true });
    // Closed from further down: the button that has the focus must be seen.
    if (button.getBoundingClientRect().top < UNDER_HEADER) jump(button.getBoundingClientRect().top + window.scrollY - window.innerHeight / 2);
  }, [next, startRef]);

  return { open, calm, cut: tour.cut, onTourState: setTour, start, skip, close };
}
