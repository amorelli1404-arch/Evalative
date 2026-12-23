"use client";

/**
 * components/dashboard/guide/GuideTooltip.tsx
 *
 * One step of the Quick guide, or its last question: a small dialog that does
 * not take the page away. Drawn here, placed by useGuideLayout.
 */

import { forwardRef, useId, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import type { GuidePlacement } from "../../../lib/guidePlacement";
import styles from "./quickGuide.module.css";

interface GuideTooltipProps {
  title: string;
  text: string;
  /** "2 of 6". Left out for the question at the end. */
  count?: string;
  placement: GuidePlacement | null;
  /** The buttons, in the order the keyboard meets them. */
  children: ReactNode;
  /** Enter on the dialog itself, where the keyboard lands at each step, does what its main button does. */
  onEnter: () => void;
  onClose?: () => void;
}

const GuideTooltip = forwardRef<HTMLDivElement, GuideTooltipProps>(function GuideTooltip({ title, text, count, placement, children, onEnter, onClose }, ref) {
  const id = useId();
  const position: CSSProperties = { left: placement?.left ?? 0, top: placement?.top ?? 0, visibility: placement ? "visible" : "hidden" };
  const handleKey = (event: KeyboardEvent<HTMLDivElement>) => {
    // Held down, Enter would run through every step.
    if (event.key === "Enter" && event.target === event.currentTarget && !event.repeat) onEnter();
  };
  return (
    <div
      ref={ref}
      role="dialog"
      aria-labelledby={`${id}-title`}
      aria-describedby={count ? `${id}-text ${id}-count` : `${id}-text`}
      tabIndex={-1}
      onKeyDown={handleKey}
      data-side={placement?.side}
      className={`${styles.tip} no-print`}
      style={position}
    >
      {placement?.arrow != null && <span aria-hidden="true" className={styles.arrow} style={{ "--guide-arrow": `${Math.round(placement.arrow)}px` } as CSSProperties} />}
      <h2 id={`${id}-title`} className={onClose ? `${styles.title} ${styles.besideClose}` : styles.title}>{title}</h2>
      <p id={`${id}-text`} className={styles.text}>{text}</p>
      <div className={styles.foot}>
        {count && <p id={`${id}-count`} className={styles.count}><span className="sr-only">Step </span>{count}</p>}
        {children}
      </div>
      {onClose && (
        <button type="button" onClick={onClose} aria-label="Close the guide" className={styles.close}>
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round"><path d="m6 6 12 12M18 6 6 18" /></svg>
        </button>
      )}
    </div>
  );
});

export default GuideTooltip;
