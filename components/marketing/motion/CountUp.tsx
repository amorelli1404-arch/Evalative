"use client";

// components/marketing/motion/CountUp.tsx
//
// Counts a FIXED sample figure up once (build-spec §3.4). Use only on fixed
// sample figures: 04 THE NUMBER (first view of the default tab) and the
// tour end-card total. Never in the interactive demo, never on plan prices.
//
// The server renders the final value in both the aria-hidden digits and an
// sr-only copy, so screen readers, no-JS and reduced motion always get the
// final number. Motion: proxy tween 0 -> value, 1.4s power3.out, start
// "top 85%", once, en-US formatting, tabular-nums, min-width in ch of the
// final string (no layout shift). If the figure is already in the viewport
// when the pattern mounts (hash link, reload mid-page) it stays final and
// does not count (review fix R18).

import { useMemo, useRef, type CSSProperties } from "react";
import { gsap, isInViewport, useMotionPattern } from "./gsap";
import { DUR, EASE, SCROLL } from "./tokens";

export interface CountUpProps {
  value: number;
  /** Intl.NumberFormat options, e.g. { style: "currency", currency: "USD", maximumFractionDigits: 0 }. */
  format?: Intl.NumberFormatOptions;
  prefix?: string;
  suffix?: string;
  /** Text for screen readers. Default: the formatted final value with prefix/suffix. */
  srText?: string;
  /** Set false to render the final value without counting (e.g. after a tab switch). */
  animate?: boolean;
  start?: string;
  duration?: number;
  className?: string;
  style?: CSSProperties;
}

export default function CountUp({
  value,
  format,
  prefix = "",
  suffix = "",
  srText,
  animate = true,
  start = SCROLL.mediaStart,
  duration = DUR.count,
  className = "",
  style,
}: CountUpProps) {
  const rootRef = useRef<HTMLSpanElement>(null);
  const digitsRef = useRef<HTMLSpanElement>(null);

  const formatter = useMemo(() => new Intl.NumberFormat("en-US", format), [format]);
  const decimals = format?.maximumFractionDigits ?? 0;
  const finalText = `${prefix}${formatter.format(value)}${suffix}`;

  useMotionPattern(
    rootRef,
    () => {
      const root = rootRef.current;
      const digits = digitsRef.current;
      if (!animate || !root || !digits || isInViewport(root)) return;

      const factor = Math.pow(10, decimals);
      const render = (v: number) => {
        const rounded = Math.round(v * factor) / factor;
        digits.textContent = `${prefix}${formatter.format(rounded)}${suffix}`;
      };
      const proxy = { v: 0 };
      render(0);
      gsap.to(proxy, {
        v: value,
        duration,
        ease: EASE.count.gsap,
        scrollTrigger: { trigger: root, start, once: true },
        onUpdate: () => render(proxy.v),
        onComplete: () => {
          digits.textContent = finalText;
        },
      });
      return () => {
        digits.textContent = finalText;
      };
    },
    [value, animate, finalText, start, duration],
  );

  return (
    <span ref={rootRef} className={`tabular-nums ${className}`} style={style}>
      <span
        key={finalText}
        ref={digitsRef}
        aria-hidden="true"
        data-count-to={value}
        style={{ display: "inline-block", minWidth: `${finalText.length}ch`, fontVariantNumeric: "tabular-nums" }}
      >
        {finalText}
      </span>
      <span className="sr-only">{srText ?? finalText}</span>
    </span>
  );
}
