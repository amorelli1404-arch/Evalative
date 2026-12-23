import { useLayoutEffect, type RefObject } from "react";
import { tabStops } from "./focus";

/**
 * components/marketing/quick-tour/useModal.ts
 *
 * Opens the browser's own modal dialog: the page behind it can't be pressed,
 * tabbed to or read out, and Escape closes it. Added here: the page does not
 * scroll meanwhile, and Tab goes round inside instead of out to the browser.
 */

// quick-tour.css
const OPEN = "tour-open";
const HAD_BAR = "tour-open--bar";

/** `first` takes the focus on opening: the name of the step, and not the first button. */
export function useModal(ref: RefObject<HTMLDialogElement>, first: RefObject<HTMLElement>, onClose: () => void): void {
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const page = document.documentElement;
    // Only where a scrollbar takes room is its room kept: on a phone nothing would stand there.
    const hasBar = window.innerWidth > page.clientWidth;
    if (!dialog.open) dialog.showModal();
    first.current?.focus({ preventScroll: true });
    page.classList.add(OPEN, ...(hasBar ? [HAD_BAR] : []));
    // Told of late: by then React may have opened it again (its double check in development).
    const closed = () => {
      if (!dialog.open) onClose();
    };
    dialog.addEventListener("close", closed);
    return () => {
      dialog.removeEventListener("close", closed);
      page.classList.remove(OPEN, HAD_BAR);
      // Closed before it goes: the chapter rail watches for that (ProgressRail.tsx).
      dialog.close();
    };
  }, [ref, first, onClose]);
}

/** Tab from the last stop to the first, and back. */
export function keepTabInside(event: { key: string; shiftKey: boolean; preventDefault: () => void }, dialog: HTMLElement): void {
  if (event.key !== "Tab") return;
  const stops = tabStops(dialog);
  const last = stops[stops.length - 1];
  const at = document.activeElement;
  if (at !== (event.shiftKey ? stops[0] : last)) return;
  event.preventDefault();
  (event.shiftKey ? last : stops[0])?.focus();
}
