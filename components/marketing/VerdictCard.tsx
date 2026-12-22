"use client";

import { useEffect, useRef, useState } from "react";
import { MARKETING_COLORS, MARKETING_FONT } from "./tokens";
import { StatusTag, spacedFigure } from "./ui";

/**
 * components/marketing/VerdictCard.tsx
 *
 * The light sample verdict card. The homepage cover has its own glass card
 * (cover/SampleCard.tsx) since 21 Dec 2026, so no page renders this one now: an outlined verdict badge, a large figure with a
 * gold underline, a confidence ring and an optional short "Why" list. It
 * always carries the "Sample data" tag. Feed it from lib/marketingSamples.ts;
 * never hard-code a figure. `bullets` and `secondaryLine` are optional.
 */
function ConfidenceRing({ value, size = 76 }: { value: number; size?: number }) {
  // Server render and first client render both show the real value, so the
  // prerendered HTML never says "0%" and hydration matches. The count-up is
  // an enhancement: it only runs when motion is allowed and the ring starts
  // off-screen, so a visible ring (the hero card) never jumps back to 0.
  const [display, setDisplay] = useState(value);
  const ringRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setDisplay(value);
    const el = ringRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const rect = el.getBoundingClientRect();
    const visibleNow = rect.bottom > 0 && rect.top < window.innerHeight;
    if (visibleNow) return;

    setDisplay(0);
    const durationMs = 700;
    let raf = 0;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        observer.disconnect();
        const start = performance.now();
        const tick = (now: number) => {
          const progress = Math.min(1, (now - start) / durationMs);
          const eased = 1 - Math.pow(1 - progress, 3);
          setDisplay(Math.round(value * eased));
          if (progress < 1) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      },
      { threshold: 0.5 },
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [value]);

  const radius = size / 2 - 6;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - display / 100);
  const c = size / 2;

  return (
    <div ref={ringRef} className="flex shrink-0 flex-col items-center" role="img" aria-label={`${value}% confidence`}>
      <div className="relative" style={{ width: size, height: size }}>
      <svg aria-hidden="true" width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: "rotate(-90deg)" }}>
        <circle cx={c} cy={c} r={radius} fill="none" stroke={MARKETING_COLORS.hairlineOnLight} strokeWidth="5" />
        <circle
          cx={c}
          cy={c}
          r={radius}
          fill="none"
          stroke={MARKETING_COLORS.indigo}
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <div
        aria-hidden="true"
        className="absolute inset-0 flex items-center justify-center text-center"
        style={{ fontFamily: MARKETING_FONT.sans, color: MARKETING_COLORS.ink }}
      >
        <span style={{ fontSize: size >= 64 ? "19px" : "13px", fontWeight: 700 }}>{display}%</span>
      </div>
      </div>
      {/* Under the ring, not inside it: the word is wider than the ring's opening. */}
      {size >= 64 && (
        <span aria-hidden="true" className="mt-1" style={{ fontFamily: MARKETING_FONT.sans, fontSize: "12px", lineHeight: 1.3, color: MARKETING_COLORS.inkMuted }}>
          confidence
        </span>
      )}
    </div>
  );
}

export interface VerdictCardData {
  title: string;
  subtitle: string;
  verdictLabel: string;
  figureValue: string;
  figureCaption: string;
  secondaryLine?: string;
  confidence: number;
  bullets?: string[];
}

export default function VerdictCard({ data, compact = false }: { data: VerdictCardData; compact?: boolean }) {
  return (
    <div
      className="w-full"
      style={{ backgroundColor: MARKETING_COLORS.cardIvory, borderRadius: 2, padding: compact ? "20px" : "28px", boxShadow: compact ? "0 1px 2px rgba(26,26,26,0.08), 0 14px 32px -20px rgba(26,26,26,0.35)" : "0 1px 2px rgba(26,26,26,0.12), 0 32px 64px -28px rgba(26,26,26,0.6)", border: `1px solid ${MARKETING_COLORS.hairlineOnLight}` }}
    >
      <div className="flex items-start justify-between gap-3 mb-1">
        <span style={{ fontFamily: MARKETING_FONT.sans, fontWeight: 700, color: MARKETING_COLORS.ink, fontSize: compact ? "14px" : "16px" }}>
          {data.title}
        </span>
        <StatusTag tone="sample" />
      </div>
      <p style={{ fontFamily: MARKETING_FONT.sans, fontSize: compact ? "12px" : "14px", color: MARKETING_COLORS.inkMuted }}>
        {data.subtitle}
      </p>

      <div className="my-4" style={{ borderTop: `1px solid ${MARKETING_COLORS.hairlineOnLight}` }} />

      <div
        className="inline-block mb-5"
        style={{
          fontFamily: MARKETING_FONT.sans,
          fontWeight: 600,
          color: MARKETING_COLORS.ink,
          border: `1.5px solid ${MARKETING_COLORS.ink}`,
          borderRadius: 2,
          padding: compact ? "6px 12px" : "10px 20px",
          fontSize: compact ? "14px" : "18px",
        }}
      >
        {data.verdictLabel}
      </div>

      <div className="flex items-start justify-between gap-4 mb-2">
        <p
          className="key-underline"
          style={{ fontFamily: MARKETING_FONT.display, fontWeight: 600, color: MARKETING_COLORS.ink, fontSize: compact ? "30px" : "44px", lineHeight: 1.02, fontVariantNumeric: "lining-nums tabular-nums" }}
        >
          {spacedFigure(data.figureValue)}
        </p>
        {!compact && <ConfidenceRing value={data.confidence} />}
      </div>

      <p className="mt-3" style={{ fontFamily: MARKETING_FONT.sans, fontSize: compact ? "12px" : "14px", color: MARKETING_COLORS.inkMuted }}>
        {data.figureCaption}
      </p>
      {data.secondaryLine && (
        <p style={{ fontFamily: MARKETING_FONT.sans, fontSize: compact ? "12px" : "14px", color: MARKETING_COLORS.inkMuted }}>
          {data.secondaryLine}
        </p>
      )}

      {compact && (
        <div className="mt-3">
          <div className="w-full" style={{ height: 4, backgroundColor: MARKETING_COLORS.hairlineOnLight, borderRadius: 2 }}>
            <div style={{ width: `${data.confidence}%`, height: "100%", backgroundColor: MARKETING_COLORS.indigo, borderRadius: 2 }} />
          </div>
          <p className="mt-2" style={{ fontFamily: MARKETING_FONT.sans, fontSize: "13px", fontWeight: 600, color: MARKETING_COLORS.ink }}>
            {data.confidence}% confidence
          </p>
        </div>
      )}

      {data.bullets && data.bullets.length > 0 && (
        <>
          <div className="my-5" style={{ borderTop: `1px solid ${MARKETING_COLORS.hairlineOnLight}` }} />
          <p className="mb-3" style={{ fontFamily: MARKETING_FONT.sans, fontWeight: 700, color: MARKETING_COLORS.ink, fontSize: "15px" }}>
            Why
          </p>
          <div className="flex flex-col gap-3">
            {data.bullets.map((bullet) => (
              <p key={bullet} style={{ fontFamily: MARKETING_FONT.sans, fontSize: "14px", lineHeight: 1.5, color: MARKETING_COLORS.ink }}>
                {bullet}
              </p>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
