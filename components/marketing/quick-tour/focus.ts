import { CHAPTERS } from "../chapters/chapters";

/**
 * components/marketing/quick-tour/focus.ts
 *
 * Where the keyboard goes when the control it was on is gone, without the
 * page moving; and the first and last stop of a dialog.
 */

/** The name of the chapter in the middle of the screen: the place one was reading. */
function readingPlace(): HTMLElement | null {
  const middle = window.innerHeight / 2;
  const chapter = CHAPTERS.find(({ id }) => {
    const box = document.getElementById(id)?.getBoundingClientRect();
    return box !== undefined && box.top <= middle && box.bottom > middle;
  });
  return document.getElementById(chapter ? `${chapter.id}-title` : "hero-title");
}

export function focusReadingPlace(): void {
  const place = readingPlace();
  if (!place) return;
  if (!place.hasAttribute("tabindex")) place.setAttribute("tabindex", "-1");
  place.focus({ preventScroll: true });
}

const canTakeFocus = (el: HTMLElement): boolean => el.isConnected && el.getClientRects().length > 0 && getComputedStyle(el).visibility === "visible";

/** Back to the control that opened the tour. The invitation is gone by then: from there it is back to the text. */
export function returnFocus(opener: HTMLElement | null): void {
  if (opener && canTakeFocus(opener)) opener.focus({ preventScroll: true });
  else focusReadingPlace();
}

const STOPS = 'a[href], button:not(:disabled), input:not(:disabled), select, textarea, summary, [tabindex="0"]';

/** What Tab stops at, in order. Of a group of choices that is the chosen one only. */
export function tabStops(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(STOPS)).filter((el) => canTakeFocus(el) && !(el instanceof HTMLInputElement && el.type === "radio" && !el.checked));
}

/** True where the arrow keys already mean something. */
export const isField = (target: EventTarget): boolean => target instanceof HTMLElement && target.matches("input, select, textarea, [contenteditable]");
