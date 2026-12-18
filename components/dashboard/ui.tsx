"use client";

/**
 * components/dashboard/ui.tsx
 *
 * The small building blocks every workspace section shares, so each section
 * only describes what it shows rather than restating the same styling.
 * Editorial rather than card-based: thin rules, generous figures, labels in
 * spaced small caps.
 */

import type { ReactNode } from "react";
import { COLORS, FONT_FAMILY } from "./theme";

export function formatCurrency(value: number): string {
  return value.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
}

export function formatSignedCurrency(value: number): string {
  return `${value >= 0 ? "+" : "−"}${formatCurrency(Math.abs(value))}`;
}

/** "$432k" / "$1.25m" for axis labels where full figures would collide. */
export function formatCompactCurrency(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000) return `$${(value / 1_000_000).toFixed(2)}m`;
  if (abs >= 1_000) return `$${Math.round(value / 1_000)}k`;
  return formatCurrency(value);
}

export function SectionTitle({ children, className = "mb-4" }: { children: ReactNode; className?: string }) {
  return (
    <h3 className={`text-xl ${className}`} style={{ fontFamily: FONT_FAMILY.display, fontWeight: 600, color: COLORS.ink, letterSpacing: "-0.01em" }}>
      {children}
    </h3>
  );
}

export function Eyebrow({ children, className = "mb-2" }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={`block text-[10.5px] uppercase ${className}`}
      style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted, letterSpacing: "0.14em", fontWeight: 500 }}
    >
      {children}
    </span>
  );
}

export function MaxBadge() {
  return (
    <span
      className="inline-block text-[10px] uppercase px-2 py-1 mb-2"
      style={{ border: `1px solid ${COLORS.gold}`, color: COLORS.gold, fontFamily: FONT_FAMILY.body, letterSpacing: "0.14em" }}
    >
      Max
    </span>
  );
}

/** Title block for the Max-only engines: badge, heading and one-line description. */
export function EngineHeader({ title, description }: { title: string; description: string }) {
  return (
    <div className="mb-6">
      <MaxBadge />
      <SectionTitle className="mb-1">{title}</SectionTitle>
      <p className="text-sm max-w-2xl" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
        {description}
      </p>
    </div>
  );
}

export const INPUT_STYLE = {
  backgroundColor: COLORS.canvas,
  borderColor: COLORS.lineStrong,
  color: COLORS.ink,
} as const;

export function NumberField({
  label, value, step, min, onChange,
}: { label: string; value: number; step: number; min: number; onChange: (v: number) => void }) {
  return (
    <label className="block">
      <span className="text-[10.5px] uppercase block mb-1.5" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted, letterSpacing: "0.1em" }}>
        {label}
      </span>
      <input
        type="number"
        step={step}
        min={min}
        value={value}
        onChange={(e) => onChange(Math.max(min, parseFloat(e.target.value) || 0))}
        className="ws-input w-full px-2.5 py-2 text-sm border"
        style={{ ...INPUT_STYLE, fontFamily: FONT_FAMILY.mono }}
      />
    </label>
  );
}

export function RangeField({
  label, display, value, min, max, step, onChange,
}: { label: string; display: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void }) {
  return (
    <div className="mb-5">
      <div className="flex justify-between items-baseline mb-2">
        <Eyebrow className="">{label}</Eyebrow>
        <span className="text-sm" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.ink }}>{display}</span>
      </div>
      <input
        type="range" min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        aria-label={label}
        className="ws-range w-full"
      />
    </div>
  );
}

/** "+2.5%" for signed slider readouts. */
export function signedPercent(value: number): string {
  return `${value >= 0 ? "+" : ""}${value}%`;
}

export function StatRow({
  label, value, strong = false, color = COLORS.ink,
}: { label: string; value: ReactNode; strong?: boolean; color?: string }) {
  return (
    <div
      className="flex justify-between gap-4 py-2 text-sm"
      style={{ fontFamily: FONT_FAMILY.body, color: strong ? COLORS.ink : COLORS.inkMuted, fontWeight: strong ? 600 : 400, borderBottom: `1px solid ${COLORS.hairline}` }}
    >
      <span>{label}</span>
      <span style={{ fontFamily: FONT_FAMILY.mono, color, fontWeight: 400 }}>{value}</span>
    </div>
  );
}

export function Meter({ percent, thin = false, color = COLORS.gold }: { percent: number; thin?: boolean; color?: string }) {
  const height = thin ? 3 : 5;
  return (
    <div className="w-full" style={{ height, backgroundColor: COLORS.hairline }}>
      <div className="ws-grow" style={{ height, width: `${Math.min(100, Math.max(0, percent))}%`, backgroundColor: color }} />
    </div>
  );
}

export function Panel({
  children, tone = "plain", padding = "p-5",
}: { children: ReactNode; tone?: "plain" | "gold"; padding?: string }) {
  return (
    <div
      className={padding}
      style={
        tone === "plain"
          ? { border: `1px solid ${COLORS.hairline}`, backgroundColor: COLORS.paper }
          : { backgroundColor: COLORS.goldSoft, borderTop: `1px solid ${COLORS.gold}` }
      }
    >
      {children}
    </div>
  );
}

/** A large editorial figure. */
export function Figure({
  children, size = "lg", color = COLORS.ink,
}: { children: ReactNode; size?: "md" | "lg" | "xl"; color?: string }) {
  const fontSize = size === "xl" ? "clamp(2.6rem, 2rem + 2.6vw, 4.25rem)" : size === "lg" ? "clamp(2rem, 1.6rem + 1.6vw, 2.9rem)" : "1.6rem";
  return (
    <span
      className="block tabular-nums"
      style={{ fontFamily: FONT_FAMILY.display, fontWeight: 500, fontSize, lineHeight: 1.02, letterSpacing: "-0.02em", color }}
    >
      {children}
    </span>
  );
}

/** Native <details> disclosure for "how is this calculated" explanations. */
export function Disclosure({ summary, children }: { summary: string; children: ReactNode }) {
  return (
    <details className="ws-disclosure mt-3">
      <summary
        className="cursor-pointer list-none text-xs inline-flex items-center gap-1.5 select-none"
        style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}
      >
        <span className="ws-disclosure-mark" aria-hidden="true">+</span>
        {summary}
      </summary>
      <div className="mt-2 text-xs leading-relaxed" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
        {children}
      </div>
    </details>
  );
}

/** Small provenance line: where a number came from. */
export function SourceNote({ children }: { children: ReactNode }) {
  return (
    <p className="text-[11px] leading-snug" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
      {children}
    </p>
  );
}

/** Underlined text action used across the workspace instead of boxy buttons. */
export function TextAction({
  children, onClick, className = "",
}: { children: ReactNode; onClick: () => void; className?: string }) {
  return (
    <button type="button" onClick={onClick} className={`ws-link text-sm ${className}`} style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
      {children}
    </button>
  );
}

export function PrimaryButton({
  children, onClick, disabled = false, type = "button",
}: { children: ReactNode; onClick?: () => void; disabled?: boolean; type?: "button" | "submit" }) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className="ws-primary px-5 py-2.5 text-sm font-medium disabled:opacity-50"
      style={{ fontFamily: FONT_FAMILY.body, backgroundColor: COLORS.ink, color: COLORS.canvas }}
    >
      {children}
    </button>
  );
}
