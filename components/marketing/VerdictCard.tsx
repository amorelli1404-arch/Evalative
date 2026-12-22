"use client";

import { useEffect, useState } from "react";
import { MARKETING_COLORS, MARKETING_FONT } from "./tokens";

/**
 * components/marketing/VerdictCard.tsx
 *
 * The floating "Property evaluation" card used across the reference
 * design (Hero, the scenario switcher, example verdicts, the final CTA):
 * an indigo-outlined verdict badge, a large figure with a gold
 * underline, a confidence ring, and a short "Why" list. One shared
 * component so the card looks identical everywhere it appears instead of
 * drifting across four hand-copied versions.
 */
function ConfidenceRing({ value, size = 76 }: { value: number; size?: number }) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReducedMotion) {
      setDisplay(value);
      return;
    }
    const durationMs = 700;
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(value * eased));
      if (progress < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  const radius = size / 2 - 6;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - display / 100);
  const c = size / 2;

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: "rotate(-90deg)" }}>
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
        className="absolute inset-0 flex flex-col items-center justify-center text-center"
        style={{ fontFamily: MARKETING_FONT.sans, color: MARKETING_COLORS.ink }}
      >
        <span style={{ fontSize: size >= 64 ? "19px" : "13px", fontWeight: 700 }}>{display}%</span>
        {size >= 64 && (
          <span style={{ fontSize: "8px", color: MARKETING_COLORS.inkMuted, letterSpacing: "0.02em" }}>confidence</span>
        )}
      </div>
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
      style={{ backgroundColor: MARKETING_COLORS.cardIvory, borderRadius: 2, padding: compact ? "20px" : "28px", boxShadow: "0 2px 4px rgba(10,12,30,0.18), 0 30px 60px -24px rgba(10,12,30,0.55)" }}
    >
      <div className="flex items-start justify-between gap-3 mb-1">
        <span style={{ fontFamily: MARKETING_FONT.sans, fontWeight: 700, color: MARKETING_COLORS.ink, fontSize: compact ? "14px" : "16px" }}>
          {data.title}
        </span>
        <span
          className="shrink-0"
          style={{
            fontFamily: MARKETING_FONT.sans,
            fontSize: "11px",
            fontWeight: 600,
            color: MARKETING_COLORS.indigo,
            border: `1px solid ${MARKETING_COLORS.indigo}`,
            borderRadius: 2,
            padding: "2px 8px",
          }}
        >
          Sample data
        </span>
      </div>
      <p style={{ fontFamily: MARKETING_FONT.sans, fontSize: compact ? "12px" : "14px", color: MARKETING_COLORS.inkMuted }}>
        {data.subtitle}
      </p>

      <div className="my-4" style={{ borderTop: `1px solid ${MARKETING_COLORS.hairlineOnLight}` }} />

      <div
        className="inline-block mb-5"
        style={{
          fontFamily: MARKETING_FONT.sans,
          fontWeight: 700,
          color: MARKETING_COLORS.indigo,
          border: `2px solid ${MARKETING_COLORS.indigo}`,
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
          style={{ fontFamily: MARKETING_FONT.sans, fontWeight: 700, color: MARKETING_COLORS.ink, fontSize: compact ? "28px" : "40px", lineHeight: 1.05 }}
        >
          {data.figureValue}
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
