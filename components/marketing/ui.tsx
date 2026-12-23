import type { ButtonHTMLAttributes, CSSProperties, ElementType, ReactNode } from "react";
import { MARKETING_COLORS as C, MARKETING_FONT as F } from "./tokens";

/**
 * components/marketing/ui.tsx
 *
 * Small shared building blocks for the marketing site so every section
 * uses the same type scale, labels and buttons instead of hand-copied
 * inline styles.
 */

export function SectionTitle({
  children,
  as: Tag = "h2",
  onDark = false,
  className = "",
  style,
  id,
}: {
  children: ReactNode;
  as?: ElementType;
  onDark?: boolean;
  className?: string;
  style?: CSSProperties;
  id?: string;
}) {
  return (
    <Tag
      id={id}
      className={className}
      style={{
        fontFamily: F.display,
        fontWeight: 500,
        fontVariantNumeric: "lining-nums",
        fontSize: "clamp(2.25rem, 1.5rem + 2.9vw, 3.75rem)",
        lineHeight: 1.08,
        letterSpacing: "-0.01em",
        color: onDark ? C.onDark : C.ink,
        textWrap: "balance",
        ...style,
      }}
    >
      {children}
    </Tag>
  );
}

export function Lede({ children, onDark = false, className = "" }: { children: ReactNode; onDark?: boolean; className?: string }) {
  return (
    <p className={className} style={{ fontFamily: F.sans, fontSize: "17px", lineHeight: 1.65, color: onDark ? C.onDarkMuted : C.inkMuted, textWrap: "pretty" }}>
      {children}
    </p>
  );
}

type Tone = "sample" | "demo" | "soon" | "live";

const TONE_LABEL: Record<Tone, string> = {
  sample: "Sample data",
  demo: "Demo prices",
  soon: "Coming next",
  live: "Works today",
};

/**
 * Honesty labels: a dot and plain words. Every illustrative figure on the site
 * carries one. No traffic-light colours: "live" is a dot in the text colour,
 * the other tones a gold one.
 */
export function StatusTag({ tone, onDark = false, children, className = "" }: { tone: Tone; onDark?: boolean; children?: ReactNode; className?: string }) {
  const live = tone === "live";
  return (
    <span className={`status-tag ${className}`} style={{ fontFamily: F.sans, color: onDark ? C.onDark : C.ink }}>
      <span aria-hidden="true" style={{ background: live ? "currentColor" : C.gold }} />
      {children ?? TONE_LABEL[tone]}
    </span>
  );
}

type ButtonVariant = "gold" | "ink" | "outlineLight" | "outlineDark";

const BUTTON_STYLE: Record<ButtonVariant, CSSProperties> = {
  gold: {}, // globals.css .mk-btn--gold
  ink: { backgroundColor: C.ink, color: C.white, border: `1px solid ${C.ink}` },
  outlineLight: { backgroundColor: "transparent", color: C.ink, border: `1px solid ${C.ink}` },
  outlineDark: { backgroundColor: "transparent", color: C.onDark, border: "1px solid rgba(247,245,239,0.45)" },
};

export function buttonProps(variant: ButtonVariant, extra = "") {
  return {
    className: `mk-btn mk-btn--${variant} rounded-full inline-flex items-center justify-center gap-2 px-7 min-h-[54px] text-[16px] font-semibold ${extra}`,
    style: { ...BUTTON_STYLE[variant], fontFamily: F.sans } as CSSProperties,
  };
}

export function Button({ variant = "ink", className = "", children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
  const p = buttonProps(variant, className);
  return (
    <button type="button" {...rest} className={p.className} style={{ ...p.style, ...rest.style }}>
      {typeof children === "string" ? <span>{children}</span> : children}
    </button>
  );
}

/** Puts a thin space between a leading sign and the currency symbol so "+$" doesn't collide. */
export function spacedFigure(value: string) {
  return value.replace(/^([+\-\u2212])\$/, "$1\u2009$");
}
