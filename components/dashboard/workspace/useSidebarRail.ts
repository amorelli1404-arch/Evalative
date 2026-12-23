"use client";

/**
 * components/dashboard/workspace/useSidebarRail.ts
 *
 * Whether the sidebar is the icon rail. On a wide screen that is the user's
 * saved choice. Between 1024 and 1279px the analysis needs the room, so it
 * starts as the rail; opening it there lasts for the visit and leaves the
 * saved choice alone.
 *
 * The page is laid out once, at its new width, and then slides into place:
 * easing the width itself would lay out every chart and card on every frame.
 */

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { DURATION_MS, EASING, prefersReducedMotion } from "../../../lib/motion";
import { useWorkspace } from "./WorkspaceProvider";

const NARROW_SCREEN = "(min-width: 1024px) and (max-width: 1279.98px)";
/** Below this the tab bar takes the sidebar's place. */
const SIDEBAR_SCREEN = "(min-width: 1024px)";

/** The open sidebar and what the rail is narrower by, as in .ws-frame. */
const OPEN_PX = 240;
const RAIL_SHIFT_PX = OPEN_PX - 72;
/** The panel's corners and padding: --ws-radius-panel and p-3 in Sidebar.tsx. */
const PANEL_RADIUS = "14px";
const PANEL_PADDING_PX = 12;

// The slide starts before the new width is painted; the server has nothing to slide.
const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;

function useMediaQuery(media: string): boolean {
  const [isMatch, setIsMatch] = useState(false);
  useEffect(() => {
    const query = window.matchMedia(media);
    const update = () => setIsMatch(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, [media]);
  return isMatch;
}

interface Slide {
  /** How far from its place the column set off, in pixels. */
  from: number;
  animations: Animation[];
}

/** How far from its place the column still is. Read from the animation's clock, so nothing is measured. */
function offsetOf(slide: Slide | null): number {
  const progress = slide?.animations[0]?.effect?.getComputedTiming().progress ?? 1;
  return slide ? slide.from * (1 - progress) : 0;
}

/** Slides the content column to its new place, and the sidebar's edge with it. Pressed again on the way, both turn round from where they are. */
function useRailSlide(hasSidebar: boolean, isRail: boolean): RefObject<HTMLDivElement> {
  const columnRef = useRef<HTMLDivElement>(null);
  const lastRef = useRef({ hasSidebar, isRail });
  const slideRef = useRef<Slide | null>(null);

  useBeforePaint(() => {
    const last = lastRef.current;
    lastRef.current = { hasSidebar, isRail };
    if (last.isRail === isRail) return;
    const from = offsetOf(slideRef.current) + (isRail ? RAIL_SHIFT_PX : -RAIL_SHIFT_PX);
    slideRef.current?.animations.forEach((animation) => animation.cancel());
    slideRef.current = null;
    const column = columnRef.current;
    // On arrival the sidebar is simply there, open or as the rail.
    if (!column || !hasSidebar || !last.hasSidebar || prefersReducedMotion()) return;

    const timing = { duration: DURATION_MS.slow, easing: EASING.layout };
    const animations = [column.animate([{ transform: `translateX(${from}px)` }, { transform: "none" }], timing)];
    const cut = (right: number) => `inset(0 ${right}px 0 0 round ${PANEL_RADIUS})`;
    // The rail keeps the open panel's width until the edge has passed, with its contents already in their place.
    const held = { width: `${OPEN_PX}px`, paddingRight: `${PANEL_PADDING_PX + RAIL_SHIFT_PX}px` };
    const sidebar = column.closest(".ws-frame")?.querySelector(".ws-sidebar");
    if (sidebar) {
      const frames = isRail ? [{ ...held, clipPath: cut(RAIL_SHIFT_PX - from) }, { ...held, clipPath: cut(RAIL_SHIFT_PX) }] : [{ clipPath: cut(-from) }, { clipPath: cut(0) }];
      animations.push(sidebar.animate(frames, timing));
    }
    slideRef.current = { from, animations };
  }, [hasSidebar, isRail]);

  return columnRef;
}

export function useSidebarRail(): { hasSidebar: boolean; isRail: boolean; toggleRail: () => void; columnRef: RefObject<HTMLDivElement> } {
  const { prefs, updatePrefs } = useWorkspace();
  const isNarrow = useMediaQuery(NARROW_SCREEN);
  const hasSidebar = useMediaQuery(SIDEBAR_SCREEN);
  const [isOpenWhileNarrow, setIsOpenWhileNarrow] = useState(false);

  const toggleRail = useCallback(() => {
    if (isNarrow) setIsOpenWhileNarrow((isOpen) => !isOpen);
    else updatePrefs((current) => ({ ...current, isSidebarCollapsed: !current.isSidebarCollapsed }));
  }, [isNarrow, updatePrefs]);

  const isRail = isNarrow ? !isOpenWhileNarrow : prefs.isSidebarCollapsed;
  return { hasSidebar, isRail, toggleRail, columnRef: useRailSlide(hasSidebar, isRail) };
}
