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
 * - Collapse: a panel that slides open and shut.
 * - Reveal: a block that fades up the first time it scrolls into view,
 *   optionally staggered by its index in a group.
 *
 * Every animation ends on `transform: none`, so nothing leaves a transform
 * behind that would become the containing block for fixed-position
 * tooltips inside a view.
 */

import { AnimatePresence, MotionConfig, motion, useAnimate, type Transition } from "framer-motion";
import { useEffect, useRef, type ReactNode } from "react";
import { DURATION_MS, SLIDE_MS, staggerDelayMs } from "../../lib/motion";

/** The editorial curve from lib/motion.ts, as a Framer bezier. */
export const EASE_EDITORIAL: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const seconds = (ms: number) => ms / 1000;

/** Spring for things that slide to a new place: the nav indicator, tab underlines. Damped past critical, so it never overshoots. */
export const SLIDE_SPRING: Transition = { type: "spring", stiffness: 520, damping: 44, mass: 0.9 };

/** Where a view enters from. */
const ENTER_FROM = { left: { x: -20, y: 0 }, right: { x: 20, y: 0 }, below: { x: 0, y: 14 } } as const;
export type EnterFrom = keyof typeof ENTER_FROM;

/** Step between staggered items, and the most any item waits. */
const STAGGER_STEP_MS = 35;
const STAGGER_MAX_MS = 180;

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
  const shown = useRef(subject);
  useEffect(() => {
    if (shown.current === subject) return;
    shown.current = subject;
    void animate(scope.current, { opacity: [0.25, 1] }, { duration: seconds(DURATION_MS.slow), ease: "easeOut" });
  }, [animate, scope, subject]);
  return (
    <motion.div
      {...rest}
      ref={scope}
      initial={{ opacity: 0, ...ENTER_FROM[from] }}
      animate={{ opacity: 1, x: 0, y: 0, transitionEnd: { transform: "none" } }}
      transition={{ duration: seconds(SLIDE_MS), ease: EASE_EDITORIAL }}
    >
      {children}
    </motion.div>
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

/** Fades a block up once, when it first comes into view. `index` staggers siblings. */
export function Reveal({
  children, index = 0, className, as = "div",
}: { children: ReactNode; index?: number; className?: string; as?: "div" | "section" | "li" }) {
  const Component = motion[as];
  return (
    <Component
      // .ws-reveal prints fully visible even if the block was never scrolled to on screen.
      className={className ? `ws-reveal ${className}` : "ws-reveal"}
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0, transitionEnd: { transform: "none" } }}
      viewport={{ once: true, margin: "0px 0px -8% 0px" }}
      transition={{ duration: seconds(SLIDE_MS), ease: EASE_EDITORIAL, delay: seconds(staggerDelayMs(index, STAGGER_STEP_MS, STAGGER_MAX_MS)) }}
    >
      {children}
    </Component>
  );
}
