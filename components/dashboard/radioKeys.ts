/**
 * components/dashboard/radioKeys.ts
 *
 * The keyboard behaviour a radio group promises: one Tab stop for the whole
 * group, and arrow keys that move the choice, wrapping at the ends.
 */

import type { KeyboardEvent } from "react";

const STEP: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

/** For the element with role="radiogroup"; its options are buttons with role="radio". */
export function handleRadioKeys(event: KeyboardEvent<HTMLElement>): void {
  const step = STEP[event.key];
  if (!step) return;
  const options = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]:not(:disabled)'));
  const current = options.findIndex((option) => option === document.activeElement);
  if (current < 0) return;
  event.preventDefault();
  const next = options[(current + step + options.length) % options.length];
  next.focus();
  next.click();
}

/** The chosen option takes the group's Tab stop, or the first one when nothing is chosen. */
export function radioTabIndex(isActive: boolean, index: number, hasChoice: boolean): 0 | -1 {
  return isActive || (!hasChoice && index === 0) ? 0 : -1;
}
