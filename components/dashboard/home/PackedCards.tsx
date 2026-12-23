"use client";

/**
 * components/dashboard/home/PackedCards.tsx
 *
 * The dashboard's sections in two columns, in the order the user chose, with
 * no gap under a short one. The page order stays the reading order; only the
 * rows each card covers are worked out from its measured height.
 */

import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { packCards } from "../../../lib/packCards";
import { Reveal } from "../motion";
import styles from "./packedCards.module.css";

/** Both as in packedCards.module.css. */
const GAP_PX = 16;
const ROW_PX = 4;

export interface PackedCard {
  key: string;
  isWide: boolean;
  content: ReactNode;
}

type Heights = Readonly<Record<string, number>>;

/** The height of every card, kept up to date as they load, open and close. */
function useCardHeights(order: string) {
  const gridRef = useRef<HTMLDivElement>(null);
  const [heights, setHeights] = useState<Heights>({});
  useLayoutEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    const contents = Array.from(grid.querySelectorAll<HTMLElement>(":scope > * > [data-card]"));
    const measure = () => {
      const measured: Heights = Object.fromEntries(contents.map((content) => [content.dataset.card, content.offsetHeight]));
      // A new width often leaves every height as it was; the cards are then left alone.
      setHeights((current) => (Object.keys(measured).every((key) => measured[key] === current[key]) ? current : measured));
    };
    const observer = new ResizeObserver(measure);
    contents.forEach((content) => observer.observe(content));
    measure();
    return () => observer.disconnect();
  }, [order]);
  return { gridRef, heights };
}

export default function PackedCards({ cards }: { cards: readonly PackedCard[] }) {
  const { gridRef, heights } = useCardHeights(cards.map((card) => card.key).join("|"));
  const places = packCards(cards.map(({ key, isWide }) => ({ isWide, height: heights[key] ?? 0 })), GAP_PX, ROW_PX);
  return (
    <div ref={gridRef} className={`ws-home-panels ${styles.cards}`}>
      {cards.map(({ key, isWide, content }, index) => {
        const { column, rowStart, rowSpan } = places[index];
        return (
          <div key={key} data-wide={isWide} className={styles.cell} style={{ "--column": column, "--rows": `${rowStart} / span ${rowSpan}` } as CSSProperties}>
            <div data-card={key}><Reveal>{content}</Reveal></div>
          </div>
        );
      })}
    </div>
  );
}
