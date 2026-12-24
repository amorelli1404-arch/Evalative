"use client";

import { useEffect } from "react";

/**
 * Opens a fold (Fold.tsx, Question.tsx) for whoever comes to it by a link: when
 * the page's address ends in its id, or in one of the older names, and when a
 * link to either is pressed. (A press on a link to the address one is at
 * already fires no hashchange.) The browser, or the link itself, scrolls there.
 *
 * `names`: the fold's id first, then its older names. Defined outside the component.
 */
export function useLinkedFold(names: readonly string[]) {
  useEffect(() => {
    const isOurs = (hash: string) => names.includes(hash.slice(1));
    const open = () => {
      const fold = document.getElementById(names[0]);
      if (fold instanceof HTMLDetailsElement && !fold.open) fold.open = true;
    };
    const fromAddress = () => {
      if (isOurs(window.location.hash)) open();
    };
    const onClick = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest("a") : null;
      if (link?.pathname === window.location.pathname && isOurs(link.hash)) open();
    };
    fromAddress();
    window.addEventListener("hashchange", fromAddress);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("hashchange", fromAddress);
      document.removeEventListener("click", onClick, true);
    };
  }, [names]);
}
