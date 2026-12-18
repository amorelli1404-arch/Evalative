import type { ButtonHTMLAttributes, CSSProperties, ElementType, ReactNode } from "react";
import { MARKETING_COLORS as C, MARKETING_FONT as F } from "./tokens";

/**
 * components/marketing/ui.tsx
 *
 * Small shared building blocks for the marketing site so every section
 * uses the same type scale, labels and buttons instead of hand-copied
 * inline styles.
 */

export function Eyebrow({ children, onDark = false, className = "" }: { children: ReactNode; onDark?: boolean; className?: string }) {
  return (
    <span
      className={`block uppercase ${className}`}
      style={{ fontFamily: F.mono, fontSize: "12px", letterSpacing: "0.14em", fontWeight: 500, color: onDark ? C.gold : C.goldText }}
    >
      {children}
    </span>
  );
}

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
        fontWeight: 600,
        fontSize: "clamp(2rem, 1.35rem + 2.6vw, 3.25rem)",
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
 * Honesty labels. Every illustrative figure on the site carries one.
 * No traffic-light colours: "live" is an ink dot (onDark on dark), the
 * other tones a gold one. 12px mono so the label stays readable.
 */
export function StatusTag({ tone, onDark = false, children, className = "" }: { tone: Tone; onDark?: boolean; children?: ReactNode; className?: string }) {
  const live = tone === "live";
  const color = onDark ? (live ? C.onDark : C.gold) : live ? C.ink : C.goldText;
  return (
    <span
      className={`inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap ${className}`}
      style={{
        fontFamily: F.mono,
        fontSize: "12px",
        letterSpacing: "0.06em",
        textTransform: "uppercase",
        fontWeight: 500,
        color,
        border: `1px solid ${onDark ? "rgba(212,175,55,0.45)" : live ? C.hairlineOnLight : "rgba(139,107,18,0.35)"}`,
        borderRadius: 2,
        padding: "3px 8px",
        lineHeight: 1.4,
      }}
    >
      <span aria-hidden="true" style={{ width: 6, height: 6, borderRadius: 999, background: live ? (onDark ? C.onDark : C.ink) : onDark ? C.gold : C.goldText }} />
      {children ?? TONE_LABEL[tone]}
    </span>
  );
}

type ButtonVariant = "gold" | "ink" | "outlineLight" | "outlineDark";

const BUTTON_STYLE: Record<ButtonVariant, CSSProperties> = {
  gold: { backgroundColor: C.gold, color: C.ink, border: `1px solid ${C.gold}` },
  ink: { backgroundColor: C.ink, color: C.white, border: `1px solid ${C.ink}` },
  outlineLight: { backgroundColor: "transparent", color: C.ink, border: `1px solid ${C.ink}` },
  outlineDark: { backgroundColor: "transparent", color: C.onDark, border: "1px solid rgba(247,245,239,0.45)" },
};

export function buttonProps(variant: ButtonVariant, extra = "") {
  return {
    className: `mk-btn inline-flex items-center justify-center gap-2 px-6 min-h-[48px] text-[15px] font-semibold ${extra}`,
    style: { ...BUTTON_STYLE[variant], fontFamily: F.sans, borderRadius: 2 } as CSSProperties,
  };
}

export function Button({ variant = "ink", className = "", children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
  const p = buttonProps(variant, className);
  return (
    <button type="button" {...rest} className={p.className} style={{ ...p.style, ...rest.style }}>
      {children}
    </button>
  );
}

/** Puts a thin space between a leading sign and the currency symbol so "+$" doesn't collide in Playfair. */
export function spacedFigure(value: string) {
  return value.replace(/^([+\-\u2212])\$/, "$1\u2009$");
}
