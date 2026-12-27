"use client";

// components/marketing/site-header/useHeaderPanel.ts
//
// What hangs below the bar under 1280px: the menu, or the list of chapters,
// one at a time. A choice, Escape, a press or the focus anywhere else closes
// it, and so does a window that grows to the desktop header.

import { useCallback, useEffect, useRef, useState } from "react";

export type Panel = "menu" | "chapters";

/** Desktop header from 1280px (xl). Below it: logo, chapter label, menu button. */
const DESKTOP_QUERY = "(min-width: 1280px)";

/** Where the focus goes when a panel opens: in the list of chapters, onto the current one. */
function firstStop(panel: Panel, inside: HTMLElement | null): HTMLElement | null {
  const current = panel === "chapters" ? inside?.querySelector<HTMLElement>("[aria-current]") : null;
  return current ?? inside?.querySelector<HTMLElement>("a, button") ?? null;
}

/** Calls `close` for Escape (true: the focus goes back) and for a press or the focus outside the header (false). */
function watchForLeaving(inside: HTMLElement | null, close: (returnFocus: boolean) => void): () => void {
  const header = inside?.closest("[data-site-header]");
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") close(true);
  };
  const away = (e: Event) => {
    if (!header || !(e.target instanceof Element) || header.contains(e.target)) return;
    // Clerk's account window hangs on the body, but belongs to the avatar in this menu.
    if (e.target.closest("[data-floating-ui-portal]")) return;
    close(false);
  };
  window.addEventListener("keydown", onKey);
  document.addEventListener("pointerdown", away);
  document.addEventListener("focusin", away);
  return () => {
    window.removeEventListener("keydown", onKey);
    document.removeEventListener("pointerdown", away);
    document.removeEventListener("focusin", away);
  };
}

export function useHeaderPanel() {
  const [panel, setPanel] = useState<Panel | null>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const labelRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLElement>(null);

  /** The focus returns to the button that opens it, unless the visitor is moving on (a link was chosen). */
  const closePanel = useCallback(
    (returnFocus: boolean) => {
      setPanel(null);
      if (!returnFocus) return;
      const opener = panel === "chapters" ? labelRef : toggleRef;
      requestAnimationFrame(() => opener.current?.focus());
    },
    [panel],
  );
  const press = (which: Panel) => (panel === which ? closePanel(true) : setPanel(which));

  useEffect(() => {
    if (!panel) return;
    const inside = panel === "chapters" ? listRef.current : menuRef.current;
    firstStop(panel, inside)?.focus();
    return watchForLeaving(inside, closePanel);
  }, [panel, closePanel]);

  useEffect(() => {
    if (!panel) return;
    const mq = window.matchMedia(DESKTOP_QUERY);
    const onChange = () => mq.matches && setPanel(null);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [panel]);

  return { panel, press, closePanel, toggleRef, labelRef, menuRef, listRef };
}
