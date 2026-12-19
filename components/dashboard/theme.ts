/**
 * components/dashboard/theme.ts
 *
 * The property workspace's own palette: deep graphite surfaces, warm
 * off-white type, forest/olive accents, amber and red reserved for risk.
 *
 * Deliberately exposes the SAME keys as lib/design-tokens.ts's COLORS
 * (paper, ink, gold, moss, clay, ...) so every existing dashboard panel
 * re-skins by changing one import, with no logic touched. The rest of the
 * site (marketing, pricing, auth pages) keeps lib/design-tokens.ts.
 *
 * Contrast (WCAG, on `canvas` #14161A): ink 14.6:1, inkMuted 6.9:1,
 * moss 5.6:1, gold 7.9:1, ochre 7.3:1, clay 4.9:1.
 */

export {
  FONT_FAMILY,
  KEY_DRIVER_LABEL,
  VERDICT_LABEL,
  VERDICT_SENTIMENT,
  type VerdictSentiment,
} from "../../lib/design-tokens";
import { FONT_FAMILY, type VerdictSentiment } from "../../lib/design-tokens";
import { COUNT_UP_MS, DRAW_MS, DURATION_MS, EASING, SETTLE_MS } from "../../lib/motion";

export const COLORS = {
  // Surfaces, darkest to lightest.
  canvas: "#14161A",
  paper: "#1A1D21",
  raised: "#22262B",
  // Row and nav hover: one step up from `paper`, one below `raised`.
  hover: "#1F2328",
  // Lines -- thin separators instead of boxed cards.
  hairline: "#2C3137",
  lineStrong: "#3D434A",
  // Type.
  ink: "#EDE8DF",
  inkMuted: "#A6A096",
  // Lightest tone still readable as small text: 4.5:1 or better on canvas, paper and raised.
  inkFaint: "#928E86",
  // Accents. `gold` is the primary accent (olive-brass), kept under its
  // legacy key so existing panels pick it up.
  gold: "#B9BC7A",
  goldSoft: "#25271C",
  navy: "#EDE8DF",
  navySoft: "#22262B",
  moss: "#7FAE88",
  mossSoft: "#1C2820",
  forest: "#4E7A5A",
  ochre: "#D9A35A",
  ochreSoft: "#2D2417",
  clay: "#D9786C",
  claySoft: "#2E1C1A",
  slate: "#959BA2",
  slateSoft: "#22262B",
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
  goldBand: alpha(COLORS.gold, 0.16),
  goldBandStrong: alpha(COLORS.gold, 0.3),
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

/** Display type is weight 500 in the workspace; body labels are 500, body text 400. */
const DISPLAY = { fontFamily: FONT_FAMILY.display, fontWeight: 500, letterSpacing: "-0.01em" } as const;
const LABEL = { fontFamily: FONT_FAMILY.body, fontSize: "10.5px", fontWeight: 500, textTransform: "uppercase" } as const;

/**
 * Type by role, not by size. Spread one into `style`:
 * `<h2 style={{ ...TYPE.sectionTitle, color: COLORS.ink }}>`.
 */
export const TYPE = {
  /** The one title at the top of a view (h2 under the page h1). */
  viewTitle: { ...DISPLAY, fontSize: "clamp(1.9rem, 1.4rem + 1.4vw, 2.6rem)", lineHeight: 1.08 },
  /** A section inside a view. */
  sectionTitle: { ...DISPLAY, fontSize: "1.75rem", lineHeight: 1.15 },
  /** A sub-section or panel heading (h3). */
  subTitle: { ...DISPLAY, fontSize: "1.5rem", lineHeight: 1.15 },
  /** A stat value in a grid of figures. */
  stat: { fontFamily: FONT_FAMILY.display, fontWeight: 500, fontSize: "1.5rem", lineHeight: 1, letterSpacing: "-0.02em", fontVariantNumeric: "tabular-nums lining-nums" },
  /** A figure in running text, a table cell or a tooltip. */
  figure: { fontFamily: FONT_FAMILY.mono, fontVariantNumeric: "tabular-nums" },
  /** Spaced small caps above a figure or section. */
  eyebrow: { ...LABEL, letterSpacing: "0.14em" },
  /** Form-field labels and table headers: the eyebrow, set a little tighter. */
  fieldLabel: { ...LABEL, letterSpacing: "0.1em" },
  /** Body copy. */
  body: { fontFamily: FONT_FAMILY.body, fontSize: "0.875rem", lineHeight: 1.6 },
  /** Source notes and other small print. */
  caption: { fontFamily: FONT_FAMILY.body, fontSize: "11px", lineHeight: 1.35 },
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
