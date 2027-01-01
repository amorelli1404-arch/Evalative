"use client";

/**
 * components/dashboard/listings/OnThisPage.tsx
 *
 * The parts of a long page as links to each. They are read from the headings
 * that are really there, so a part that has nothing to show is not named.
 */

import { useEffect, useState, type RefObject } from "react";
import { COLORS, TYPE } from "../theme";
import { TextAction } from "../ui";

interface Part {
  id: string;
  title: string;
}

/** Fewer than this many are seen without help. */
const FEWEST = 4;

const partsOf = (root: HTMLElement): Part[] => Array.from(root.querySelectorAll<HTMLElement>("section.ws-panel > header h3[id]")).map(({ id, textContent }) => ({ id, title: textContent ?? "" }));

export default function OnThisPage({ rootRef }: { rootRef: RefObject<HTMLElement | null> }) {
  const [parts, setParts] = useState<Part[]>([]);
  useEffect(() => {
    const root = rootRef.current;
    if (root === null) return undefined;
    const read = () => setParts((before) => {
      const now = partsOf(root);
      return JSON.stringify(now) === JSON.stringify(before) ? before : now;
    });
    read();
    // Parts come and go with the stage and with what is still loading.
    const observer = new MutationObserver(read);
    observer.observe(root, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [rootRef]);
  if (parts.length < FEWEST) return null;
  const go = (id: string) => {
    const heading = document.getElementById(id);
    if (heading === null) return;
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
    heading.closest("section")?.scrollIntoView({ block: "start" });
  };
  return (
    <nav aria-label="Parts of this listing" className="no-print">
      <ul className="flex flex-wrap gap-x-5" style={{ ...TYPE.body, color: COLORS.ink }}>
        {parts.map(({ id, title }) => <li key={id}><TextAction className="min-h-[44px] text-[16px]" onClick={() => go(id)}>{title}</TextAction></li>)}
      </ul>
    </nav>
  );
}
