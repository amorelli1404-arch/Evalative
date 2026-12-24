"use client";

/**
 * components/dashboard/guide/useGuideLayout.ts
 *
 * Keeps the Quick guide's tooltip and ring with the control they explain. It
 * waits for the control to arrive and to stand still, scrolls it into view
 * with room for the tooltip, and then measures on every frame, so scrolling,
 * a resized window, a fold opening or an address bar sliding away are all
 * the same case. The places themselves are worked out in
 * lib/guidePlacement.ts.
 */

import { useEffect, useRef, useState, type RefObject } from "react";
import { guideScrollBy, placeGuide, ringAround, type Box, type GuidePlacement } from "../../../lib/guidePlacement";
import { prefersReducedMotion, scrollBehaviorFor } from "../../../lib/motion";
import { boxOf, findTarget, openFoldsAround, freeArea, freeAreaAfterScroll, isPinned } from "./guideDom";

/** How long a step looks for its control before it is shown in the corner. It keeps looking after that. */
const WAIT_MS = 1200;
/** Frames in the same place before a control counts as standing still; views slide in. */
const CALM_FRAMES = 3;
const CALM_WAIT_MS = 600;
/** While the page scrolls to its new place the tooltip already stands where it will be. */
const SCROLL_MS = 900;

export interface GuideLayout {
  placement: GuidePlacement | null;
  /** Null while there is no control to point at. */
  ring: Box | null;
  /** The control does not move with the page, so neither does its ring. */
  isPinned: boolean;
}

const NOTHING: GuideLayout = { placement: null, ring: null, isPinned: false };

const isNear = (a: Box, b: Box): boolean => Math.abs(a.left - b.left) <= 1 && Math.abs(a.top - b.top) <= 1 && Math.abs(a.width - b.width) <= 1 && Math.abs(a.height - b.height) <= 1;
const isSame = (a: GuideLayout, b: GuideLayout): boolean => JSON.stringify(a) === JSON.stringify(b);
const rounded = (box: Box): Box => ({ left: Math.round(box.left), top: Math.round(box.top), width: Math.round(box.width), height: Math.round(box.height) });

/** Scrolls `target` into view and returns where it will then be. */
function bringIntoView(target: Element, tip: Pick<Box, "width" | "height">): Box {
  if (isPinned(target)) {
    // Only the sidebar's own list can hide part of it.
    target.scrollIntoView({ block: "nearest" });
    return boxOf(target);
  }
  const box = boxOf(target);
  const furthest = document.documentElement.scrollHeight - window.innerHeight - window.scrollY;
  const by = Math.min(furthest, Math.max(-window.scrollY, guideScrollBy(box, tip, freeAreaAfterScroll())));
  if (Math.abs(by) <= 1) return box;
  window.scrollBy({ top: by, behavior: scrollBehaviorFor(prefersReducedMotion()) });
  return { ...box, top: box.top - by };
}

interface Tracking {
  selector: string | null;
  tip: HTMLElement;
  /** The corner of the page the ring is measured from, so that it scrolls with the page by itself. */
  origin: HTMLElement;
  onLayout: (layout: GuideLayout) => void;
  onSettled: () => void;
}

/** Follows one step until it is stopped. */
function track({ selector, tip, origin, onLayout, onSettled }: Tracking): () => void {
  const startedAt = window.performance.now();
  let frame = 0;
  let isSettled = false;
  let last: Box | null = null;
  let calm = 0;
  let foundAt = 0;
  let goal: { box: Box; until: number } | null = null;
  let width = window.innerWidth;

  const settle = () => {
    if (isSettled) return;
    isSettled = true;
    onSettled();
  };
  const show = (target: Element | null, box: Box | null, placeAt: Box | null) => {
    const isFixed = target !== null && isPinned(target);
    const from = isFixed ? { left: 0, top: 0 } : origin.getBoundingClientRect();
    const ring = box && ringAround(box, document.documentElement.clientWidth);
    onLayout({
      placement: placeGuide(placeAt, { width: tip.offsetWidth, height: tip.offsetHeight }, freeArea()),
      ring: ring && rounded({ ...ring, left: ring.left - from.left, top: ring.top - from.top }),
      isPinned: isFixed,
    });
  };
  /** True once the control has stopped moving, and has been scrolled to. */
  const hasArrived = (target: Element, box: Box, now: number): boolean => {
    if (calm > CALM_FRAMES) return true;
    if (last === null) foundAt = now;
    calm = last !== null && isNear(box, last) ? calm + 1 : 0;
    last = box;
    if (calm < CALM_FRAMES && now - foundAt < CALM_WAIT_MS) return false;
    calm = CALM_FRAMES + 1;
    goal = { box: bringIntoView(target, { width: tip.offsetWidth, height: tip.offsetHeight }), until: now + SCROLL_MS };
    return true;
  };
  const measure = (now: number) => {
    frame = window.requestAnimationFrame(measure);
    // Only until the control is found: after that a reader may close the form again.
    if (selector !== null && last === null) openFoldsAround(selector);
    const target = selector === null ? null : findTarget(selector);
    if (target === null) {
      last = null;
      calm = 0;
      if (selector !== null && !isSettled && now - startedAt < WAIT_MS) return;
      show(null, null, null);
      settle();
      return;
    }
    // A phone that is turned lays the page out anew, and the control may end up off the screen: it is looked up again.
    // Only the width counts: an address bar that slides away or a keyboard changes the height.
    if (window.innerWidth !== width) {
      width = window.innerWidth;
      last = null;
      calm = 0;
      goal = null;
    }
    const box = boxOf(target);
    if (!hasArrived(target, box, now)) {
      if (isSettled) show(target, box, box);
      return;
    }
    if (goal && (now > goal.until || isNear(box, goal.box))) goal = null;
    show(target, boxOf(target), goal?.box ?? boxOf(target));
    settle();
  };

  frame = window.requestAnimationFrame(measure);
  return () => window.cancelAnimationFrame(frame);
}

interface GuideLayoutOptions {
  /** Names what is shown; null when nothing is. A new name starts over. */
  step: string | null;
  /** The control, or null for something that stands in the corner. */
  selector: string | null;
  tipRef: RefObject<HTMLElement>;
  originRef: RefObject<HTMLElement>;
  /** The tooltip has reached its place: the moment to move the keyboard to it. */
  onSettled: () => void;
}

export function useGuideLayout({ step, selector, tipRef, originRef, onSettled }: GuideLayoutOptions): GuideLayout {
  const [layout, setLayout] = useState<GuideLayout>(NOTHING);
  const [settledStep, setSettledStep] = useState<string | null>(null);
  const whenSettled = useRef(onSettled);
  whenSettled.current = onSettled;

  useEffect(() => {
    const tip = tipRef.current;
    const origin = originRef.current;
    setSettledStep(null);
    if (step === null || tip === null || origin === null) {
      setLayout(NOTHING);
      return undefined;
    }
    // The ring belongs to the step before; the tooltip waits where it is until this one has found its control.
    setLayout((current) => ({ ...current, ring: null }));
    return track({
      selector,
      tip,
      origin,
      onLayout: (next) => setLayout((current) => (isSame(current, next) ? current : next)),
      onSettled: () => setSettledStep(step),
    });
  }, [step, selector, tipRef, originRef]);

  // Not before the tooltip is drawn in its place: nothing can be moved to it while it is hidden.
  useEffect(() => {
    if (settledStep !== null) whenSettled.current();
  }, [settledStep]);

  return layout;
}
