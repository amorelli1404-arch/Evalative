/**
 * components/dashboard/theme.ts
 *
 * The property workspace's own identity: one near-black sheet divided by thin
 * lines, white and gray type, a white main action, and color only where it
 * means something: green for gains, red for risk, amber for caution and sample
 * data, the company's gold for the years ahead. Inter with tabular figures
 * for everything that is read or compared; the serif of the wordmark only for
 * the person's name and the names of their homes.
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
import type { CSSProperties } from "react";
import type { VerdictSentiment } from "../../lib/design-tokens";
import { CHART_MS, COUNT_UP_MS, DRAW_MS, DURATION_MS, EASING, SETTLE_MS, SLIDE_MS } from "../../lib/motion";

/**
 * The workspace's typefaces by role, so a call site says what the text is: a
 * name, a heading, running text or a figure.
 */
const INTER = "var(--font-inter), ui-sans-serif, system-ui, sans-serif";
const SERIF = "var(--font-cormorant), Georgia, 'Times New Roman', serif";
export const FONT_FAMILY = { name: SERIF, display: INTER, body: INTER, mono: INTER } as const;

export const COLORS = {
  // Surfaces, darkest to lightest.
  canvas: "#0A0A0A",
  /** The sidebar and the top bar: one step off the canvas, one below a card. */
  sidebar: "#0B0B0B",
  paper: "#0E0E0E",
  raised: "#1C1C1C",
  /** A block set into a card. */
  inset: "#131313",
  // Row and nav hover: one step up from `paper`, one below `raised`.
  hover: "#161616",
  // Lines -- thin separators instead of boxed cards. Too faint to be the
  // only edge of a control; fields use `inkFaint`.
  hairline: "#282828",
  lineStrong: "#474747",
  // Type.
  ink: "#FAFAFA",
  inkMuted: "#B8B8B8",
  // Lightest tone still readable as small text: 4.5:1 or better on canvas, paper and raised.
  inkFaint: "#9E9E9E",
  // White: active navigation, focus, links, primary actions, value ranges
  // and the user's own assumptions. Never good or bad.
  accent: "#E8E8E8",
  /** The accent under the pointer. */
  accentStrong: "#FFFFFF",
  accentSoft: "#242424",
  // Gains.
  moss: "#55C99A",
  mossSoft: "#122A21",
  // Fills and marks only: too dark for text.
  forest: "#3F8E6E",
  // Caution and sample data.
  ochre: "#E9B66D",
  ochreSoft: "#2B2316",
  // The first screen's warm light, from the company's gold: the dial, the years ahead, marks over the photo. Never a judgment.
  gold: "#F0BC5E",
  goldLight: "#F9DFAE",
  // Risk.
  clay: "#F08080",
  claySoft: "#331D1D",
  slate: "#9E9E9E",
  slateSoft: "#1C1C1C",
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

/** Corners are --ws-radius (controls) and --ws-radius-panel (panels) in app/globals.css; this is the round status dot. */
export const RADIUS = { dot: "50%" } as const;

/** Headings are weight 600 with tight tracking; labels 500; running text 400. */
const DISPLAY = { fontFamily: FONT_FAMILY.display, fontWeight: 600 } as const;
const LABEL = { fontFamily: FONT_FAMILY.body, fontSize: "0.875rem", fontWeight: 600, letterSpacing: 0 } as const;
const TABULAR = "tabular-nums lining-nums";

/**
 * Type by role, not by size. Spread one into `style`:
 * `<h2 style={{ ...TYPE.sectionTitle, color: COLORS.ink }}>`.
 */
export const TYPE = {
  /** The person's name on the dashboard. */
  personName: { fontFamily: FONT_FAMILY.name, fontWeight: 500, fontSize: "clamp(2.25rem, 1.7rem + 1.7vw, 3.25rem)", lineHeight: 1.02, letterSpacing: "-0.01em" },
  /** The name of a home over its photograph. */
  homeName: { fontFamily: FONT_FAMILY.name, fontWeight: 600, fontSize: "clamp(1.75rem, 1.5rem + 0.8vw, 2.25rem)", lineHeight: 1.08, letterSpacing: "-0.005em" },
  /** The name of a home over its photograph: 32px on a phone, 48px on a desktop. */
  stageName: { fontFamily: FONT_FAMILY.name, fontWeight: 500, fontSize: "clamp(2rem, 1.65rem + 1.5vw, 3rem)", lineHeight: 1.04, letterSpacing: "-0.025em" },
  /** The property name at the top of the workspace (the page h1): 26px on a phone, 36px on a desktop. */
  pageTitle: { ...DISPLAY, fontSize: "clamp(1.625rem, 1.42rem + 0.92vw, 2.25rem)", lineHeight: 1.12, letterSpacing: "-0.022em" },
  /** The one title at the top of a view (h2 under the page h1): 24px on a phone, 30px on a desktop. */
  viewTitle: { ...DISPLAY, fontSize: "clamp(1.5rem, 1.37rem + 0.57vw, 1.875rem)", lineHeight: 1.18, letterSpacing: "-0.022em" },
  /** A section inside a view: 19px to 22px. */
  sectionTitle: { ...DISPLAY, fontSize: "clamp(1.1875rem, 1.1rem + 0.35vw, 1.375rem)", lineHeight: 1.25, letterSpacing: "-0.015em" },
  /** A sub-section or card heading (h3): 17px. */
  subTitle: { ...DISPLAY, fontSize: "1.0625rem", lineHeight: 1.3, letterSpacing: "-0.01em" },
  /** The headline figure of a view: the verdict, the estimated value. 30px to 38px. */
  heroFigure: { ...DISPLAY, fontSize: "clamp(1.875rem, 1.7rem + 0.75vw, 2.375rem)", lineHeight: 1.05, letterSpacing: "-0.03em", fontVariantNumeric: TABULAR },
  /** A prominent figure beside a heading or in a summary row: 26px. */
  figureLarge: { ...DISPLAY, fontSize: "1.625rem", lineHeight: 1.1, letterSpacing: "-0.025em", fontVariantNumeric: TABULAR },
  /** A stat value in a grid of figures: 22px. */
  stat: { ...DISPLAY, fontSize: "1.375rem", lineHeight: 1.1, letterSpacing: "-0.02em", fontVariantNumeric: TABULAR },
  /** A figure in running text, a table cell or a tooltip. */
  figure: { fontFamily: FONT_FAMILY.mono, fontVariantNumeric: TABULAR },
  /** The short label above a figure or section. */
  eyebrow: LABEL,
  /** Form-field labels and table headers. */
  fieldLabel: LABEL,
  /** Body copy: 16px. Nothing meant to be read is set smaller than the 14px of `caption` and `source`. */
  body: { fontFamily: FONT_FAMILY.body, fontSize: "1rem", lineHeight: 1.5 },
  /** Supporting text under a figure or heading. A page can set it at body size with --ws-caption-size. */
  caption: { fontFamily: FONT_FAMILY.body, fontSize: "var(--ws-caption-size, 0.875rem)", lineHeight: 1.45 },
  /** Where a figure comes from and when: source lines and notes. A page can set it at body size with --ws-source-size. */
  source: { fontFamily: FONT_FAMILY.body, fontSize: "var(--ws-source-size, 0.875rem)", lineHeight: 1.45 },
} as const;

/** One color for each thing a chart measures, so a line means the same on every page. */
export const METRIC_COLOR = {
  /** What the home is worth, asks or could sell for, and the price index. */
  value: COLORS.accent,
  /** Rent, and rental listings (the amber diamond on the map). */
  rent: COLORS.ochre,
  /** The mortgage: what is still owed and its rate. */
  loan: COLORS.slate,
  /** Homes for sale and how long they have been listed (the green circle on the map). */
  listings: COLORS.moss,
} as const;

/**
 * Section rhythm, as Tailwind class strings (the classes are written out in
 * full so Tailwind's scanner keeps them).
 */
export const SPACE = {
  /** Root of a view: its major sections. */
  view: "flex flex-col gap-6",
  /** Blocks inside one section. */
  block: "flex flex-col gap-4",
  /** Tightly related items: a heading, its figures and its note. */
  stack: "flex flex-col gap-3",
  /** Rows that open in place (Fold.tsx), one under the other. */
  folds: "flex flex-col gap-2",
  /** Cards beside and below each other. */
  cards: "grid gap-4",
  /** A ruled break between two merged views. */
  divider: "mt-8 pt-6",
  /** Heading on the left, body on the right; one column below lg. */
  split: "grid lg:grid-cols-12 gap-5 lg:gap-6",
  /** The one padding a Panel or Card uses. */
  panel: "p-4 md:p-5",
} as const;

/** Motion, by the names call sites use. The one table of timings is INTERACTION_MS in lib/motion.ts; app/globals.css mirrors it. */
export const MOTION = {
  fastMs: DURATION_MS.fast,
  baseMs: DURATION_MS.base,
  slowMs: DURATION_MS.slow,
  /** Documented exceptions: one-shot data animations, not interface feedback. */
  countUpMs: COUNT_UP_MS,
  drawMs: DRAW_MS,
  chartMs: CHART_MS,
  settleMs: SETTLE_MS,
  slideMs: SLIDE_MS,
  ease: EASING.standard,
  easeEditorial: EASING.editorial,
} as const;

/**
 * The fill of a bar, square or line told apart by its color. With the class
 * `ws-print-ink` it prints in the gray given here, so neighbors stay apart
 * on paper, where the dark theme's own colors would not.
 */
export const inkFill = (color: string, ink: string): CSSProperties => ({ backgroundColor: color, "--ws-print-ink": ink }) as CSSProperties;
