"use client";

/**
 * components/dashboard/guide/useGuideKeys.ts
 *
 * The keyboard while the Quick guide is open. Escape ends it from anywhere on
 * the page, unless a dialog, a menu or an explanation is open: that closes
 * first. Tab goes on from the tooltip's last button into the control it
 * explains, and Shift+Tab from that control back; everywhere else Tab moves
 * through the page as always.
 */

import { useEffect, useRef, type RefObject } from "react";
import { focusableIn, isDialogOpen } from "./guideDom";

interface GuideKeys {
  isOpen: boolean;
  tipRef: RefObject<HTMLElement>;
  findControl: () => Element | null;
  onEscape: () => void;
}

function moveWithTab(event: KeyboardEvent, tip: HTMLElement | null, control: Element | null): void {
  if (tip === null || control === null) return;
  const inTip = focusableIn(tip);
  const inControl = focusableIn(control);
  const from = event.shiftKey ? inControl[0] : inTip[inTip.length - 1];
  const to = event.shiftKey ? inTip[inTip.length - 1] : inControl[0];
  if (from === undefined || to === undefined || document.activeElement !== from) return;
  event.preventDefault();
  to.focus();
}

export function useGuideKeys(keys: GuideKeys): void {
  const { isOpen } = keys;
  const latest = useRef(keys);
  latest.current = keys;

  useEffect(() => {
    if (!isOpen) return undefined;
    const handle = (event: KeyboardEvent) => {
      // Whatever used the key first has it; an open explanation (Term.tsx) does not even let it through.
      if (event.defaultPrevented || isDialogOpen()) return;
      const { tipRef, findControl, onEscape } = latest.current;
      if (event.key === "Escape") onEscape();
      else if (event.key === "Tab") moveWithTab(event, tipRef.current, findControl());
    };
    document.addEventListener("keydown", handle);
    return () => document.removeEventListener("keydown", handle);
  }, [isOpen]);
}
