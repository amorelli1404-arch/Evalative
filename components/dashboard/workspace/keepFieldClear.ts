/**
 * components/dashboard/workspace/keepFieldClear.ts
 *
 * Keeps a text field that has just taken the focus clear of the bars at the
 * top and bottom of the screen. For buttons and links the browser does this
 * itself, from the scroll margins in globals.css; for a text field it only
 * brings the caret into view, which can leave the field behind a bar.
 */

import type { FocusEvent } from "react";

const TEXT_FIELD = "textarea, input:not([type=checkbox]):not([type=radio]):not([type=file]):not([type=range])";
/** From 1024px there is no bar at the bottom of the screen. */
const HAS_BOTTOM_BAR = "(max-width: 1023.98px)";

export function keepFieldClear(event: FocusEvent<HTMLElement>): void {
  const field = event.target;
  // A dialog covers the bars and scrolls by itself.
  if (!field.matches(TEXT_FIELD) || field.closest("[aria-modal=true], dialog") !== null) return;
  const { top, bottom } = field.getBoundingClientRect();
  const style = window.getComputedStyle(field);
  const above = top - parseFloat(style.scrollMarginTop);
  const below = bottom + parseFloat(style.scrollMarginBottom) - window.innerHeight;
  if (above < 0) window.scrollBy(0, above);
  // Never so far that the top of the field goes under the bar above it.
  else if (below > 0 && window.matchMedia(HAS_BOTTOM_BAR).matches) window.scrollBy(0, Math.min(above, below));
}
