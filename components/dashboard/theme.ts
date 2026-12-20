/**
 * components/dashboard/theme.ts
 *
 * The property workspace's own identity: cool graphite surfaces, neutral
 * type, one steel-blue accent, emerald for gains, red for risk and amber
 * for caution and sample data. One typeface (Inter) with tabular figures.
 *
 * The rest of the site (marketing, pricing, auth pages) keeps
 * lib/design-tokens.ts and its own fonts.
 *
 * Contrast is pinned by lib/themeContrast.test.ts: every text colour is
 * 4.5:1 or better on canvas, paper, hover and raised.
 */

export {
  KEY_DRIVER_LABEL,
  VERDICT_LABEL,
  VERDICT_SENTIMENT,
  type VerdictSentiment,
} from "../../lib/design-tokens";
import type { VerdictSentiment } from "../../lib/design-tokens";
import { COUNT_UP_MS, DRAW_MS, DURATION_MS, EASING, SETTLE_MS } from "../../lib/motion";

/**
 * The workspace's one typeface. The three keys are roles, kept so a call
 * site says what the text is: a heading, running text or a figure.
 */
const INTER = "var(--font-inter), ui-sans-serif, system-ui, sans-serif";
export const FONT_FAMILY = { display: INTER, body: INTER, mono: INTER } as const;

export const COLORS = {
  // Surfaces, darkest to lightest.
  canvas: "#0F1114",
  paper: "#15181C",
  raised: "#1F2329",
  // Row and nav hover: one step up from `paper`, one below `raised`.
  hover: "#1A1E23",
  // Lines -- thin separators instead of boxed cards. Too faint to be the
  // only edge of a control; fields use `inkFaint`.
  hairline: "#272C33",
  lineStrong: "#3A414A",
  // Type.
  ink: "#E8EAED",
  inkMuted: "#A3A9B1",
  // Lightest tone still readable as small text: 4.5:1 or better on canvas, paper and raised.
  inkFaint: "#8A919A",
  // The one brand colour: active navigation, focus, links, primary actions,
  // value ranges and the user's own assumptions. Never good or bad.
  accent: "#7DA7D9",
  accentSoft: "#18222E",
  // Gains.
  moss: "#5DB58A",
  mossSoft: "#14251D",
  // Fills and marks only: too dark for text.
  forest: "#3F7F60",
  // Caution and sample data.
  ochre: "#D9A35A",
  ochreSoft: "#2A2114",
  // Risk.
  clay: "#D9756B",
  claySoft: "#2B1917",
  slate: "#8F96A0",
  slateSoft: "#1F2329",
} as const;

export const SENTIMENT_STYLE: Record<VerdictSentiment, { fg: string; bg: string; label: string; symbol: string }> = {
  favorable: { fg: COLORS.moss, bg: COLORS.mossSoft, label: "Favorable", symbol: "●" },
  caution: { fg: COLORS.ochre, bg: COLORS.ochreSoft, label: "Worth watching", symbol: "◐" },
  unfavorable: { fg: COLORS.clay, bg: COLORS.claySoft, label: "Not favorable", symbol: "○" },
  neutral: { fg: COLORS.slate, bg: COLORS.slateSoft, label: "Insufficient data", symbol: "–" },
};

const HEX_COLOR = /^#([0-9a-f]{6})$/i;

/**
 * A palette colour at the given opacity, as an rgba() string -- so a tint is
 * always derived from a token instead of retyping its RGB values. `opacity`
 * is clamped to 0..1; anything that is not a six-digit hex is returned as is.
 */
export function alpha(hex: string, opacity: number): string {
  const match = HEX_COLOR.exec(hex.trim());
  if (!match) return hex;
  const channels = [0, 2, 4].map((start) => parseInt(match[1].slice(start, start + 2), 16));
  const clamped = Number.isFinite(opacity) ? Math.min(1, Math.max(0, opacity)) : 1;
  return `rgba(${channels.join(", ")}, ${clamped})`;
}

/** The translucent washes the workspace uses, each named for where it sits. */
export const TINT = {
  /** Verdict factor bars (InvestmentAssessmentPanel). */
  claySoft: alpha(COLORS.clay, 0.22),
  ochreSoft: alpha(COLORS.ochre, 0.22),
  mossSoft: alpha(COLORS.moss, 0.22),
  /** Value-range bands (ValuationSpectrum). */
  accentBand: alpha(COLORS.accent, 0.16),
  accentBandStrong: alpha(COLORS.accent, 0.3),
  /** Text scrim over the opening photograph (PropertyHeader). */
  canvasScrim: alpha(COLORS.canvas, 0.85),
  /** Soft fill under a single chart line. */
  areaFill: 0.07,
} as const;

export const SHADOW = {
  /** Tooltips and other small things floating over a chart. */
  popover: `0 8px 24px ${alpha("#000000", 0.35)}`,
  /** The report sheet lifted off the canvas. */
  sheet: `0 24px 60px ${alpha("#000000", 0.32)}`,
} as const;

/** Square corners throughout; the only curve is the round status dot. */
export const RADIUS = { none: 0, dot: "50%" } as const;

/** Headings are weight 600 with tight tracking; labels 500; running text 400. */
const DISPLAY = { fontFamily: FONT_FAMILY.display, fontWeight: 600 } as const;
const LABEL = { fontFamily: FONT_FAMILY.body, fontSize: "11px", fontWeight: 500, textTransform: "uppercase" } as const;
const TABULAR = "tabular-nums lining-nums";

/**
 * Type by role, not by size. Spread one into `style`:
 * `<h2 style={{ ...TYPE.sectionTitle, color: COLORS.ink }}>`.
 */
export const TYPE = {
  /** The property name at the top of the workspace (the page h1). */
  pageTitle: { ...DISPLAY, fontSize: "clamp(1.75rem, 1.35rem + 1.5vw, 2.5rem)", lineHeight: 1.1, letterSpacing: "-0.025em" },
  /** The one title at the top of a view (h2 under the page h1). */
  viewTitle: { ...DISPLAY, fontSize: "clamp(1.5rem, 1.3rem + 0.7vw, 1.875rem)", lineHeight: 1.15, letterSpacing: "-0.02em" },
  /** A section inside a view. */
  sectionTitle: { ...DISPLAY, fontSize: "1.25rem", lineHeight: 1.25, letterSpacing: "-0.015em" },
  /** A sub-section or panel heading (h3). */
  subTitle: { ...DISPLAY, fontSize: "1.0625rem", lineHeight: 1.3, letterSpacing: "-0.01em" },
  /** The headline figure of a view: the verdict, the estimated value. */
  heroFigure: { ...DISPLAY, fontSize: "clamp(2rem, 1.6rem + 1.2vw, 2.75rem)", lineHeight: 1.05, letterSpacing: "-0.03em", fontVariantNumeric: TABULAR },
  /** A prominent figure beside a heading or in a summary row. */
  figureLarge: { ...DISPLAY, fontSize: "1.75rem", lineHeight: 1.1, letterSpacing: "-0.025em", fontVariantNumeric: TABULAR },
  /** A stat value in a grid of figures. */
  stat: { ...DISPLAY, fontSize: "1.375rem", lineHeight: 1.1, letterSpacing: "-0.02em", fontVariantNumeric: TABULAR },
  /** A figure in running text, a table cell or a tooltip. */
  figure: { fontFamily: FONT_FAMILY.mono, fontVariantNumeric: TABULAR },
  /** Spaced small caps above a figure or section. */
  eyebrow: { ...LABEL, letterSpacing: "0.08em" },
  /** Form-field labels and table headers: the eyebrow, set a little tighter. */
  fieldLabel: { ...LABEL, letterSpacing: "0.06em" },
  /** Body copy. */
  body: { fontFamily: FONT_FAMILY.body, fontSize: "0.875rem", lineHeight: 1.6 },
  /** Supporting text under a figure or heading. */
  caption: { fontFamily: FONT_FAMILY.body, fontSize: "12px", lineHeight: 1.45 },
  /** Where a figure comes from and when: source lines and notes. */
  source: { fontFamily: FONT_FAMILY.body, fontSize: "11px", lineHeight: 1.45, letterSpacing: "0.01em" },
} as const;

/**
 * Section rhythm, as Tailwind class strings (the classes are written out in
 * full so Tailwind's scanner keeps them).
 */
export const SPACE = {
  /** Root of a view: its major sections. */
  view: "flex flex-col gap-14",
  /** Blocks inside one section. */
  block: "flex flex-col gap-10",
  /** Tightly related items: a heading, its figures and its note. */
  stack: "flex flex-col gap-5",
  /** A ruled break between two merged views. */
  divider: "mt-16 pt-12",
  /** Heading on the left, body on the right; one column below lg. */
  split: "grid lg:grid-cols-12 gap-8 lg:gap-14",
  /** The one padding a Panel uses. */
  panel: "p-5",
} as const;

/**
 * Motion. Interface feedback runs 150-250ms; `transition` values are ready
 * to drop into `style`. The CSS side (app/globals.css) mirrors the numbers.
 */
export const MOTION = {
  fastMs: DURATION_MS.fast,
  baseMs: DURATION_MS.base,
  slowMs: DURATION_MS.slow,
  /** Documented exceptions: one-shot data animations, not interface feedback. */
  countUpMs: COUNT_UP_MS,
  drawMs: DRAW_MS,
  settleMs: SETTLE_MS,
  ease: EASING.standard,
  easeEditorial: EASING.editorial,
} as const;
