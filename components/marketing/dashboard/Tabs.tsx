"use client";

// components/marketing/dashboard/Tabs.tsx
//
// Quiet words on a hairline, used by the sheet of "The dashboard".
// A thin gold line slides to the open one. Arrow keys, Home
// and End as in every tab list (cards/cards.css).

import { useEffect, useRef, type KeyboardEvent, type ReactNode } from "react";
import "../cards/cards.css";

export interface TabItem<Id extends string> {
  id: Id;
  label: ReactNode;
}

export interface TabsProps<Id extends string> {
  /** Name of the list for screen readers. */
  label: string;
  items: readonly TabItem<Id>[];
  active: Id;
  onSelect: (id: Id) => void;
  /** A tab's element id is `${idPrefix}${id}`. */
  idPrefix: string;
  panelId: string;
  className?: string;
}

export default function Tabs<Id extends string>({ label, items, active, onSelect, idPrefix, panelId, className = "" }: TabsProps<Id>) {
  const listRef = useRef<HTMLDivElement>(null);
  const lineRef = useRef<HTMLSpanElement>(null);

  // The line lies under the open tab, in whichever row it stands, also after the letters have arrived or the window has changed.
  useEffect(() => {
    const list = listRef.current;
    const line = lineRef.current;
    if (!list || !line) return;
    const place = () => {
      const tab = list.querySelector<HTMLElement>('[aria-selected="true"]');
      if (tab) line.style.transform = `translate(${tab.offsetLeft}px, ${tab.offsetTop + tab.offsetHeight - list.offsetHeight}px) scaleX(${tab.offsetWidth})`;
    };
    place();
    if (!("ResizeObserver" in window)) return;
    const sizes = new ResizeObserver(place);
    sizes.observe(list);
    Array.from(list.children).forEach((tab) => sizes.observe(tab));
    return () => sizes.disconnect();
  }, [active]);

  const onKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const n = items.length;
    let next = i;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = (i + 1) % n;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = (i - 1 + n) % n;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = n - 1;
    else return;
    e.preventDefault();
    onSelect(items[next].id);
    listRef.current?.querySelectorAll<HTMLElement>('[role="tab"]')[next]?.focus();
  };

  return (
    <div className={`quiet-tabs ${className}`}>
      <div ref={listRef} role="tablist" aria-label={label} className="quiet-tabs__list">
        {items.map((item, i) => (
          <button
            key={item.id}
            id={`${idPrefix}${item.id}`}
            role="tab"
            type="button"
            aria-selected={item.id === active}
            aria-controls={panelId}
            tabIndex={item.id === active ? 0 : -1}
            onClick={() => onSelect(item.id)}
            onKeyDown={(e) => onKey(e, i)}
          >
            {item.label}
          </button>
        ))}
      </div>
      <span ref={lineRef} aria-hidden="true" className="quiet-tabs__line" />
    </div>
  );
}
