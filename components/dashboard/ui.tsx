"use client";

/**
 * components/dashboard/ui.tsx
 *
 * The small building blocks every workspace section shares, so each section
 * only describes what it shows rather than restating the same styling.
 * Editorial rather than card-based: thin rules, generous figures, plain
 * labels in sentence case. States (hover, focus, touch sizes) are in
 * workspace.css.
 */

import type { CSSProperties, ReactNode } from "react";
import { ApiError } from "../../lib/api/client";
import { COLORS, FONT_FAMILY } from "./theme";
import "./workspace.css";

export function formatCurrency(value: number): string {
  return value.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
}

/** The invisible joiner keeps a sign and its figure on one line. */
export function formatSignedCurrency(value: number): string {
  return `${value >= 0 ? "+" : "−"}\u2060${formatCurrency(Math.abs(value))}`;
}

/** Sentences from lib/ that join two clauses with a dash read with a comma or a colon here. */
export function plainSentence(text: string): string {
  return text.replace(/ (?:--|\u2014) (?=(?:and|but|unless) )/g, ", ").replace(/ (?:--|\u2014) /g, ": ");
}

/**
 * Whether this build has a data service to talk to at all (lib/api/client.ts).
 * Without one no address can be looked up and nothing can be saved, and the
 * workspace says so before anyone tries.
 */
export const HAS_DATA_SERVICE = Boolean(process.env.NEXT_PUBLIC_API_BASE_URL);

const NO_SERVICE = "This version has no live data service yet";

/** The way to the address form. Without a service the form only explains itself, and the button must not promise more. */
export const CONNECT_LABEL = HAS_DATA_SERVICE ? "Connect a property" : "How connecting will work";

/** Names of views that only work on a connected property. */
export const planned = (name: string): string => (HAS_DATA_SERVICE ? name : `${name} (planned)`);

/** Why a list of the visitor's own is empty-handed. "Try again" only where trying again can help. */
export function cannotLoad(what: string, error: unknown): string {
  if (!HAS_DATA_SERVICE) return `${NO_SERVICE}, so ${what} can't be loaded.`;
  if (error instanceof ApiError && error.status === 401) return `Sign in to see ${what}.`;
  return `Could not load ${what} right now. Try again shortly.`;
}

/** Why something one asked for did not happen. */
export function explainFailure(error: unknown, fallback: string): string {
  if (!HAS_DATA_SERVICE) return `${NO_SERVICE}. ${fallback}`;
  if (error instanceof ApiError && error.status === 401) return "Sign in first, then try again.";
  return error instanceof Error ? error.message : fallback;
}

/** To the address form, which stands below the sheet on the Overview: the top of that page would hide it. */
export function goToConnectForm(onNavigate: (tab: "overview") => void) {
  onNavigate("overview");
  window.setTimeout(() => {
    const form = document.getElementById("connect-property");
    form?.scrollIntoView({ block: "start", behavior: "instant" });
    form?.focus({ preventScroll: true });
  }, 0);
}

/** "$432k" / "$1.25m" for axis labels where full figures would collide. */
export function formatCompactCurrency(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000) return `$${(value / 1_000_000).toFixed(2)}m`;
  if (abs >= 1_000) return `$${Math.round(value / 1_000)}k`;
  return formatCurrency(value);
}

/** What a view answers, in one line, with a few words beside it. The first thing in every section. */
export function ViewHeader({ title, badge, children }: { title: string; badge?: ReactNode; children?: ReactNode }) {
  return (
    <header className="grid lg:grid-cols-12 gap-x-12 gap-y-4 items-end">
      <div className={children ? "lg:col-span-7" : "lg:col-span-9"}>
        {badge}
        <h2
          style={{ fontFamily: FONT_FAMILY.display, fontWeight: 500, fontSize: "clamp(2.125rem, 1.6rem + 1.9vw, 3.25rem)", lineHeight: 1.05, letterSpacing: "-0.01em", color: COLORS.ink, textWrap: "balance" }}
        >
          {title}
        </h2>
      </div>
      {children ? (
        <div className="lg:col-span-5 text-[15px] leading-relaxed" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted, textWrap: "pretty" }}>
          {children}
        </div>
      ) : null}
    </header>
  );
}

/** `lg` opens a stretch of the page (an h2); the usual size names a block inside a view (an h3). */
export function SectionTitle({ children, id, size = "md", className = "mb-4" }: { children: ReactNode; id?: string; size?: "md" | "lg"; className?: string }) {
  const Tag = size === "lg" ? "h2" : "h3";
  return (
    <Tag
      id={id}
      className={`${size === "lg" ? "text-[30px] leading-tight sm:text-[36px]" : "text-[18px] leading-snug"} ${className}`}
      style={{ fontFamily: size === "lg" ? FONT_FAMILY.display : FONT_FAMILY.body, fontWeight: size === "lg" ? 500 : 600, color: COLORS.ink, letterSpacing: "-0.005em", textWrap: "balance" }}
    >
      {children}
    </Tag>
  );
}

/** The name of a figure or a group of fields. */
export function Eyebrow({ children, className = "mb-2" }: { children: ReactNode; className?: string }) {
  return (
    <span className={`block text-[13px] leading-snug font-semibold ${className}`} style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
      {children}
    </span>
  );
}

/** The plan's name. */
export function PlanBadge({ plan, className = "" }: { plan: "Pro" | "Max"; className?: string }) {
  return (
    <span
      className={`inline-block shrink-0 rounded-sm px-2 py-0.5 text-[13px] font-semibold leading-snug ${className}`}
      style={{ border: `1px solid ${plan === "Max" ? COLORS.gold : COLORS.lineStrong}`, color: plan === "Max" ? COLORS.gold : COLORS.inkMuted, fontFamily: FONT_FAMILY.body }}
    >
      {plan}
    </span>
  );
}

/** Title block for the Max-only engines: badge, heading and one-line description. */
export function EngineHeader({ title, description }: { title: string; description: string }) {
  return (
    <div className="mb-10">
      <ViewHeader title={title} badge={<PlanBadge plan="Max" className="mb-3" />}>
        {description}
      </ViewHeader>
    </div>
  );
}

export const INPUT_STYLE = {
  backgroundColor: COLORS.canvas,
  borderColor: COLORS.lineStrong,
  color: COLORS.ink,
} as const;

/** A list to choose from, looking like the other fields. */
export function SelectField<T extends string>({
  label, value, options, onChange, className = "",
}: { label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; className?: string }) {
  return (
    <label className={`ws-field ${className}`}>
      <span className="text-[13px] leading-snug block mb-1.5" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
        {label}
      </span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className="ws-input w-full px-3 border"
        style={{ ...INPUT_STYLE, backgroundColor: COLORS.canvas, fontFamily: FONT_FAMILY.body }}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </label>
  );
}

export function NumberField({
  label, value, step, min, onChange,
}: { label: string; value: number; step: number; min: number; onChange: (v: number) => void }) {
  return (
    <label className="ws-field">
      <span className="text-[13px] leading-snug block mb-1.5" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
        {label}
      </span>
      <input
        type="number"
        inputMode="decimal"
        step={step}
        min={min}
        value={value}
        onChange={(e) => onChange(Math.max(min, parseFloat(e.target.value) || 0))}
        className="ws-input w-full px-3 border"
        style={{ ...INPUT_STYLE, fontFamily: FONT_FAMILY.mono }}
      />
    </label>
  );
}

/** Fills the slider's track up to its thumb (workspace.css). */
export function rangeFill(value: number, min: number, max: number): CSSProperties {
  const share = max > min ? Math.min(1, Math.max(0, (value - min) / (max - min))) : 0;
  return { "--at": share.toFixed(4) } as CSSProperties;
}

export function RangeField({
  label, display, value, min, max, step, onChange,
}: { label: string; display: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void }) {
  return (
    <div className="mb-5">
      <div className="flex justify-between items-baseline gap-4 mb-1">
        <Eyebrow className="">{label}</Eyebrow>
        <span className="text-base font-semibold" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.ink }}>{display}</span>
      </div>
      <input
        type="range" min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        aria-label={label}
        aria-valuetext={display}
        className="ws-range w-full"
        style={rangeFill(value, min, max)}
      />
    </div>
  );
}

/** "+2.5%" for signed slider readouts; no change has no sign. */
export function signedPercent(value: number): string {
  if (value === 0) return "0%";
  return `${value >= 0 ? "+" : "−"}${Math.abs(value)}%`;
}

export function StatRow({
  label, value, strong = false, color = COLORS.ink,
}: { label: string; value: ReactNode; strong?: boolean; color?: string }) {
  return (
    <div
      className="flex justify-between items-baseline gap-4 py-2.5 text-sm"
      style={{ fontFamily: FONT_FAMILY.body, color: strong ? COLORS.ink : COLORS.inkMuted, fontWeight: strong ? 600 : 400, borderBottom: `1px solid ${COLORS.hairline}` }}
    >
      <span>{label}</span>
      <span className="text-right" style={{ fontFamily: FONT_FAMILY.mono, color, fontWeight: strong ? 600 : 500 }}>{value}</span>
    </div>
  );
}

export function Meter({ percent, thin = false, color = COLORS.gold }: { percent: number; thin?: boolean; color?: string }) {
  const height = thin ? 4 : 6;
  return (
    <div className="ws-mark-soft w-full" style={{ height, borderRadius: height, backgroundColor: COLORS.hairline }}>
      <div className="ws-grow ws-mark" style={{ height, borderRadius: height, width: `${Math.min(100, Math.max(0, percent))}%`, backgroundColor: color }} />
    </div>
  );
}

export function Panel({
  children, tone = "plain", padding = tone === "gold" ? "p-6 sm:p-7" : "p-5 sm:p-6",
}: { children: ReactNode; tone?: "plain" | "gold"; padding?: string }) {
  return (
    <div
      className={`min-w-0 rounded-md ${padding} ${tone === "gold" ? "ws-plate" : ""}`}
      style={{ backgroundColor: tone === "plain" ? COLORS.paper : undefined }}
    >
      {children}
    </div>
  );
}

/** A large editorial figure. */
export function Figure({
  children, size = "lg", color = COLORS.ink,
}: { children: ReactNode; size?: "md" | "lg" | "xl"; color?: string }) {
  const fontSize = size === "xl" ? "clamp(3rem, 2.3rem + 3vw, 4.75rem)" : size === "lg" ? "clamp(2.375rem, 1.9rem + 1.6vw, 3.25rem)" : "2rem";
  return (
    <span className="block" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 500, fontSize, lineHeight: 1.02, letterSpacing: "-0.01em", color }}>
      {children}
    </span>
  );
}

/** Running text in a view. */
export function Text({ children, tone = "muted", className = "" }: { children: ReactNode; tone?: "ink" | "muted"; className?: string }) {
  return (
    <p className={`max-w-[68ch] text-[15px] leading-relaxed ${className}`} style={{ fontFamily: FONT_FAMILY.body, color: tone === "ink" ? COLORS.ink : COLORS.inkMuted, textWrap: "pretty" }}>
      {children}
    </p>
  );
}

/** Figures side by side: two on a phone, `across` from a tablet up. */
export function Stats({ across = 3, children, className = "" }: { across?: number; children: ReactNode; className?: string }) {
  return (
    <div className={`ws-stats ${className}`} style={{ "--across": across } as CSSProperties}>
      {children}
    </div>
  );
}

/** A figure with its name above and a line about it below. Stands in <Stats>. */
export function Stat({ label, value, note, color }: { label: string; value: ReactNode; note?: ReactNode; color?: string }) {
  return (
    <div className="ws-stat">
      <Eyebrow className="mb-1">{label}</Eyebrow>
      <Figure size="md" color={color}>{value}</Figure>
      {note ? (
        <p className="mt-1.5 max-w-[38ch] text-[13px] leading-snug" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{note}</p>
      ) : null}
    </div>
  );
}

/** A view with nothing to show yet: why, and the way on. */
export function NothingYet({ children, action, onAction }: { children: ReactNode; action?: string; onAction?: () => void }) {
  return (
    <Panel>
      <div className="flex flex-wrap items-center justify-between gap-x-10 gap-y-5">
        <Text tone="ink" className="min-w-0 flex-1 basis-[18rem]">{children}</Text>
        {action && onAction ? <PrimaryButton onClick={onAction}>{action}</PrimaryButton> : null}
      </div>
    </Panel>
  );
}

/** Native <details> disclosure for "how is this calculated" explanations. */
export function Disclosure({ summary, children }: { summary: string; children: ReactNode }) {
  return (
    <details className="ws-disclosure mt-3">
      <summary
        className="cursor-pointer list-none text-sm inline-flex items-center gap-1.5 py-1 select-none"
        style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}
      >
        <span className="ws-disclosure-mark" aria-hidden="true">+</span>
        {summary}
      </summary>
      <div className="mt-1 max-w-[70ch] text-sm leading-relaxed" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
        {children}
      </div>
    </details>
  );
}

/** Small provenance line: where a number came from. */
export function SourceNote({ children }: { children: ReactNode }) {
  return (
    <p className="max-w-[80ch] text-[13px] leading-normal" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
      {children}
    </p>
  );
}

/** Underlined text action used across the workspace instead of boxy buttons. `inline` for one inside a sentence. */
export function TextAction({
  children, onClick, className = "", muted = false, inline = false,
}: { children: ReactNode; onClick: () => void; className?: string; muted?: boolean; inline?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`ws-link ${inline ? "ws-link--inline" : "text-sm"} ${className}`}
      style={{ fontFamily: FONT_FAMILY.body, color: muted ? COLORS.inkMuted : COLORS.ink }}
    >
      {children}
    </button>
  );
}

/** Paper on the night: one per form. */
export function PrimaryButton({
  children, onClick, disabled = false, type = "button",
}: { children: ReactNode; onClick?: () => void; disabled?: boolean; type?: "button" | "submit" }) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className="ws-primary px-6 text-[15px] font-semibold"
      style={{ fontFamily: FONT_FAMILY.body, backgroundColor: COLORS.ink, color: COLORS.canvas }}
    >
      {children}
    </button>
  );
}

/** One of a few: a plan's views, a project type, a measure to rank by. Spread on a <button>. */
export function choiceProps(isActive: boolean): { className: string; "data-active": "" | undefined } {
  return { className: "ws-choice", "data-active": isActive ? "" : undefined };
}

/**
 * A table that may be wider than the phone: it scrolls sideways by itself,
 * shades the edge that has more behind it, and can be scrolled by keyboard.
 */
export function TableScroll({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="ws-table" role="region" aria-label={label} tabIndex={0} style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
      {children}
    </div>
  );
}

export function Th({ children, align = "right" }: { children?: ReactNode; align?: "left" | "right" }) {
  return (
    <th scope="col" className={`py-2.5 pr-5 text-[13px] font-semibold whitespace-nowrap ${align === "left" ? "text-left" : "text-right"}`} style={{ color: COLORS.inkMuted }}>
      {children}
    </th>
  );
}

/** A figure in a table; a name (left) may take two lines before the table starts to scroll. */
export function Td({ children, align = "right", color = COLORS.inkMuted }: { children?: ReactNode; align?: "left" | "right"; color?: string }) {
  return (
    <td className={`py-3 pr-5 ${align === "left" ? "ws-td-name text-left" : "text-right"}`} style={{ color }}>
      {children}
    </td>
  );
}
