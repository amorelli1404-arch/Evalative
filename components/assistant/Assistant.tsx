"use client";

/**
 * components/assistant/Assistant.tsx
 *
 * The site's assistant: ready answers to the questions people ask, and a walk
 * through the homepage. Mounted once, in app/layout.tsx, so a conversation
 * goes along from page to page. Here is only the small button and what is
 * open; the window (AssistantPanel.tsx, with every answer in it) and the walk
 * (WalkCard.tsx) are fetched when somebody wants them.
 *
 * No AI and no request: what is typed never leaves the browser.
 */

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ComponentType } from "react";
import type { AssistantPanelProps } from "./AssistantPanel";
import { AskIcon } from "./AskButton";
import { ASK_EVENT, isDashboard, loadPanel, loadWalk, openAssistant, takeErrand, warmAssistant } from "./openAssistant";
import { useCorner } from "./useCorner";
import type { WalkCardProps } from "./WalkCard";
import "./assistant.css";

/** Nothing may stand between a person and logging in. */
const isQuiet = (pathname: string) => pathname.startsWith("/sign-in") || pathname.startsWith("/sign-up");

type Open = "panel" | "walk" | null;

export default function Assistant() {
  const pathname = usePathname() ?? "/";
  const [isMounted, setIsMounted] = useState(false);
  const [open, setOpen] = useState<Open>(null);
  const [Panel, setPanel] = useState<ComponentType<AssistantPanelProps> | null>(null);
  const [Walk, setWalk] = useState<ComponentType<WalkCardProps> | null>(null);
  /** The window gave the focus back to the button, and it is still there. */
  const [hasFocusBack, setHasFocusBack] = useState(false);
  const opener = useRef<HTMLElement | null>(null);
  /** What stood on the screen at the moment of a press. */
  const shown = useRef<Open>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => setIsMounted(true), []);
  useEffect(() => {
    shown.current = open;
  }, [open]);

  const startWalk = useCallback(() => {
    loadWalk().then(
      ({ default: Card }) => {
        setWalk(() => Card);
        setOpen("walk");
      },
      () => undefined, // offline: the page is there to scroll
    );
  }, []);

  useEffect(() => {
    const onAsk = (event: Event) => {
      const { detail } = event as CustomEvent<HTMLElement>;
      opener.current = detail;
      setHasFocusBack(false);
      // Decided now, not when the file has arrived: pressed twice while it is on its way, the window opens and stays.
      const next = shown.current === "panel" ? null : "panel";
      loadPanel().then(
        ({ default: Window }) => {
          setPanel(() => Window);
          setOpen(next);
        },
        // The window could not be fetched: the FAQ is a page of its own.
        () => window.location.assign("/faq"),
      );
    };
    window.addEventListener(ASK_EVENT, onAsk);
    return () => window.removeEventListener(ASK_EVENT, onAsk);
  }, []);

  // What the last page asked this one to do. A walk ends where its page ends,
  // and the window closes at the dashboard: it would lie over its content, and no button there opens it.
  useEffect(() => {
    if (pathname === "/") {
      if (takeErrand("walk")) startWalk();
    } else {
      setOpen((now) => (now === "walk" || isDashboard(pathname) ? null : now));
    }
  }, [pathname, startWalk]);

  const close = useCallback((returnsFocus: boolean) => {
    setOpen(null);
    if (!returnsFocus) return;
    const back = opener.current;
    if (back !== button.current && back?.isConnected && back.getClientRects().length > 0) back.focus({ preventScroll: true });
    else setHasFocusBack(button.current !== null);
  }, []);

  // The button is hidden while the window is open, so it can only take the focus once that is gone.
  useEffect(() => {
    if (hasFocusBack && open === null) button.current?.focus({ preventScroll: true });
  }, [hasFocusBack, open]);

  const hasButton = isMounted && !isDashboard(pathname) && !isQuiet(pathname);
  const isClear = useCorner(button, hasButton && open === null);
  const isShown = isClear || (hasFocusBack && open === null);

  if (!isMounted || isQuiet(pathname)) return null;
  return (
    <div className="ask no-print" data-tone={isDashboard(pathname) ? "slate" : "evening"} data-open={open ?? undefined}>
      {hasButton && (
        <button
          ref={button}
          type="button"
          className="ask-button"
          data-shown={isShown}
          aria-label="Ask a question"
          aria-haspopup="dialog"
          tabIndex={isShown ? 0 : -1}
          aria-hidden={!isShown}
          onPointerEnter={warmAssistant}
          onFocus={warmAssistant}
          onBlur={() => setHasFocusBack(false)}
          onClick={(event) => openAssistant(event.currentTarget)}
        >
          <AskIcon size={21} />
        </button>
      )}
      {open === "panel" && Panel && <Panel pathname={pathname} onClose={close} onWalk={startWalk} />}
      {open === "walk" && Walk && <Walk onClose={() => close(false)} />}
    </div>
  );
}
