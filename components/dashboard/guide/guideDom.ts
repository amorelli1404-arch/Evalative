/**
 * components/dashboard/guide/guideDom.ts
 *
 * What the Quick guide reads from the page: the control a step points at, the
 * room between the bars, and what the keyboard can reach inside a control.
 */

import type { Box, FreeArea } from "../../../lib/guidePlacement";

/** Parts of the frame that stay put while the page scrolls. */
const PINNED = ".ws-sidebar, .ws-bar, .ws-bottom-bar";
const FOCUSABLE = 'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), summary, [tabindex]:not([tabindex="-1"])';

export function boxOf(element: Element): Box {
  const { left, top, width, height } = element.getBoundingClientRect();
  return { left, top, width, height };
}

const isShown = (element: Element): boolean => element.getClientRects().length > 0;

/** The first match that is on screen: the wide and the narrow layout each have a menu and a print button of their own. */
export function findTarget(selector: string): Element | null {
  return Array.from(document.querySelectorAll(selector)).find(isShown) ?? null;
}

/** Opens the folds a control waits in, and the control's own where it says so (EditFigures.tsx), so a step never points at a closed form. */
export function openFoldsAround(selector: string): void {
  document.querySelectorAll(selector).forEach((element) => {
    element.querySelector<HTMLDetailsElement>(":scope > details[data-guide-open]:not([open])")?.setAttribute("open", "");
    for (let fold = element.parentElement?.closest("details:not([open])"); fold; fold = fold.parentElement?.closest("details:not([open])")) fold.setAttribute("open", "");
  });
}

export const isPinned = (element: Element): boolean => element.closest(PINNED) !== null;

/** The screen without the bar at its top and, on narrow screens, the one at its bottom. */
export function freeArea(): FreeArea {
  const topBar = findTarget(".ws-frame .ws-bar");
  const bottomBar = findTarget(".ws-bottom-bar");
  return {
    left: 0,
    top: Math.max(0, topBar?.getBoundingClientRect().bottom ?? 0),
    right: document.documentElement.clientWidth,
    bottom: bottomBar?.getBoundingClientRect().top ?? window.innerHeight,
  };
}

/** The same once the page has scrolled: the bar stands lower while something above it, like the sample's note, is still in view. */
export function freeAreaAfterScroll(): FreeArea {
  const topBar = findTarget(".ws-frame .ws-bar");
  const area = freeArea();
  if (topBar === null) return area;
  const stuckAt = parseFloat(window.getComputedStyle(topBar).top) || 0;
  return { ...area, top: Math.min(area.top, stuckAt + topBar.getBoundingClientRect().height) };
}

/** What Tab stops at in `element`, itself included. */
export function focusableIn(element: Element): HTMLElement[] {
  const inside = Array.from(element.querySelectorAll<HTMLElement>(FOCUSABLE));
  const all = element instanceof HTMLElement && element.matches(FOCUSABLE) ? [element, ...inside] : inside;
  return all.filter((candidate) => isShown(candidate) && candidate.tabIndex >= 0);
}

/** A dialog lies over the page: Escape is for it, and so is the keyboard. */
export const isDialogOpen = (): boolean => document.querySelector('dialog[open], [aria-modal="true"]') !== null;

export const currentHref = (): string => `${window.location.pathname}${window.location.search}${window.location.hash}`;

/** Opens an address of this workspace in place: the shell and the open view both follow the address on popstate. */
export function openAddress(href: string): void {
  if (href === currentHref()) return;
  window.history.pushState(null, "", href);
  window.dispatchEvent(new PopStateEvent("popstate"));
}

const SCROLL_WAIT_MS = 1500;

/** Scrolls to `y` as soon as the page, whose view may still be drawing, is long enough. */
export function scrollBackTo(y: number): void {
  const deadline = window.performance.now() + SCROLL_WAIT_MS;
  const attempt = () => {
    const isLongEnough = document.documentElement.scrollHeight - window.innerHeight >= y;
    if (isLongEnough || window.performance.now() > deadline) window.scrollTo({ top: y, behavior: "auto" });
    else window.requestAnimationFrame(attempt);
  };
  window.requestAnimationFrame(attempt);
}
