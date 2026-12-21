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
 * - ViewTransition: each view rises and fades in as it replaces the last.
 * - Reveal: a block that fades up the first time it scrolls into view,
 *   optionally staggered by its index in a group.
 *
 * Every animation ends on `transform: none`, so nothing leaves a transform
 * behind that would become the containing block for fixed-position
 * tooltips inside a view.
 */

import { MotionConfig, motion, type Transition } from "framer-motion";
import type { ReactNode } from "react";
import { DURATION_MS, staggerDelayMs } from "../../lib/motion";

/** The editorial curve from lib/motion.ts, as a Framer bezier. */
export const EASE_EDITORIAL: [number, number, number, number] = [0.16, 1, 0.3, 1];

const seconds = (ms: number) => ms / 1000;

/** Spring for things that slide to a new place: the nav indicator, tab underlines. */
export const SLIDE_SPRING: Transition = { type: "spring", stiffness: 520, damping: 42, mass: 0.9 };

/** Step between staggered items, and the most any item waits. */
const STAGGER_STEP_MS = 55;
const STAGGER_MAX_MS = 330;

export function WorkspaceMotion({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={{ duration: seconds(DURATION_MS.slow), ease: EASE_EDITORIAL }}>
      {children}
    </MotionConfig>
  );
}

/** The open view. Keyed by the caller, so it remounts (and enters) on every view change. */
export function ViewTransition({ children, ...rest }: { children: ReactNode } & Record<`data-${string}`, string | boolean>) {
  return (
    <motion.div
      {...rest}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0, transitionEnd: { transform: "none" } }}
      transition={{ duration: seconds(DURATION_MS.slow + 70), ease: EASE_EDITORIAL }}
    >
      {children}
    </motion.div>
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
      transition={{ duration: seconds(DURATION_MS.slow + 150), ease: EASE_EDITORIAL, delay: seconds(staggerDelayMs(index, STAGGER_STEP_MS, STAGGER_MAX_MS)) }}
    >
      {children}
    </Component>
  );
}
