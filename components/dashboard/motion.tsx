"use client";

/**
 * components/dashboard/motion.tsx
 *
 * The workspace's motion primitives, on Framer Motion. Durations and curves
 * come from lib/motion.ts, so CSS and JS motion share one rhythm.
 *
 * - WorkspaceMotion: wraps the workspace once. reducedMotion="user" turns
 *   every transform animation below into an instant change for people who
 *   ask their system for less motion (opacity still fades, briefly).
 * - ViewTransition: each view slides in from the side the reader moved to.
 *   Its entrance is CSS (.ws-in-* in app/globals.css): it stays smooth while
 *   the new view is being drawn, and a page from the server is not blank
 *   until its scripts have loaded.
 * - Collapse: a panel that slides open and shut.
 *
 * Every animation ends on `transform: none`, so nothing leaves a transform
 * behind that would become the containing block for fixed-position
 * tooltips inside a view.
 */

import { AnimatePresence, MotionConfig, motion, useAnimate, type Transition } from "framer-motion";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { DURATION_MS, INTERACTION_MS, SLIDE_MS } from "../../lib/motion";

/** The curves from lib/motion.ts, as Framer beziers: out for arrivals, in and out for changes of size or place. */
export const EASE_EDITORIAL: [number, number, number, number] = [0.16, 1, 0.3, 1];
export const EASE_LAYOUT: [number, number, number, number] = [0.4, 0, 0.2, 1];

export const seconds = (ms: number) => ms / 1000;

/** For the marker of the open item sliding to its new place: the nav indicator, tab underlines. */
export const MARKER_MOVE: Transition = { duration: seconds(INTERACTION_MS.tab), ease: EASE_LAYOUT };

/** Where a view enters from. */
const ENTER_CLASS = { left: "ws-in-left", right: "ws-in-side", below: "ws-in-up" } as const;
export type EnterFrom = keyof typeof ENTER_CLASS;

export function WorkspaceMotion({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={{ duration: seconds(DURATION_MS.slow), ease: EASE_EDITORIAL }}>
      {children}
    </MotionConfig>
  );
}

/**
 * The open view. Keyed by the caller, so it remounts (and enters) on every
 * view change. When only `subject` changes -- another property under the
 * same view -- the content dips and returns in place, keeping its state.
 */
export function ViewTransition({ children, subject, from = "below", ...rest }: { children: ReactNode; subject?: string; from?: EnterFrom } & Record<`data-${string}`, string | boolean>) {
  const [scope, animate] = useAnimate<HTMLDivElement>();
  // From the first render only, and gone once played: another class, or coming back from the print preview, would play the entrance again.
  const [enterClass, setEnterClass] = useState<string | undefined>(ENTER_CLASS[from]);
  // On a page from the server it can have played before React was there to hear that it ended.
  useEffect(() => {
    if (scope.current.getAnimations().length === 0) setEnterClass(undefined);
  }, [scope]);
  const shown = useRef(subject);
  useEffect(() => {
    if (shown.current === subject) return;
    shown.current = subject;
    void animate(scope.current, { opacity: [0.25, 1] }, { duration: seconds(DURATION_MS.slow), ease: "easeOut" });
  }, [animate, scope, subject]);
  return (
    <div {...rest} ref={scope} className={enterClass} onAnimationEnd={(event) => { if (event.target === event.currentTarget) setEnterClass(undefined); }}>
      {children}
    </div>
  );
}

/** A panel that slides open and shut. Its content is only there while it is open. */
export function Collapse({ isOpen, children, id, className }: { isOpen: boolean; children: ReactNode; id?: string; className?: string }) {
  return (
    <AnimatePresence initial={false}>
      {isOpen && (
        <motion.div
          key="content"
          id={id}
          className={className}
          initial={{ height: 0, opacity: 0, overflow: "hidden" }}
          animate={{ height: "auto", opacity: 1, transitionEnd: { overflow: "visible" } }}
          exit={{ height: 0, opacity: 0, overflow: "hidden", transition: { duration: seconds(DURATION_MS.base), ease: EASE_EDITORIAL } }}
          transition={{ duration: seconds(SLIDE_MS), ease: EASE_EDITORIAL }}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
