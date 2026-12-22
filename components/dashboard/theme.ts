/**
 * components/dashboard/theme.ts
 *
 * The property workspace's own palette: the homepage's evening
 * (components/marketing/evening.css) after the lamps are on. Warm night for
 * the ground, the wood of the plates for what lies on it, cotton paper for
 * what is pressed, brass for the one thing that is chosen.
 *
 * Deliberately exposes the SAME keys as lib/design-tokens.ts's COLORS
 * (paper, ink, gold, moss, clay, ...) so every dashboard panel re-skins by
 * changing one import, with no logic touched. SHEET below is the same for
 * what stands on paper: the assessment, the one sheet of the workspace.
 *
 * Contrast (WCAG 2.2) on `canvas` / on `raised`: ink 16.8 / 14.1,
 * inkMuted 10.2 / 8.6, inkFaint 6.4 / 5.4, gold 10.4 / 8.8, moss 10.3 / 8.6,
 * ochre 9.0 / 7.6, clay 6.5 / 5.5, forest 6.6 / 5.5. Borders of fields
 * (lineStrong) 4.3 / 3.7.
 *
 * Marks were checked against colour blindness as well: moss and clay stay
 * apart (deutan delta E 11.7), so do estimate and comparables (gold and
 * forest, 26.5). No mark relies on that: a sign, a word or a place says the
 * same thing.
 */

export {
  FONT_FAMILY,
  KEY_DRIVER_LABEL,
  VERDICT_LABEL,
  VERDICT_SENTIMENT,
  type VerdictSentiment,
} from "../../lib/design-tokens";
import type { VerdictSentiment } from "../../lib/design-tokens";

export const COLORS = {
  // Surfaces, darkest to lightest.
  canvas: "#15100F",
  paper: "#1F1816",
  raised: "#2A201D",
  // Lines: thin separators instead of boxed cards.
  hairline: "var(--ws-hairline, #3B302B)", // lighter on a plate (workspace.css)
  lineStrong: "#8A7568",
  // Type.
  ink: "#F7F1E6",
  inkMuted: "#C9BDAF",
  inkFaint: "#A1948A",
  // Accents. `gold` is the brand's brass; used for what is chosen and for the
  // estimate, not as decoration.
  gold: "#E0BD5A",
  goldSoft: "#2C2114",
  navy: "#F7F1E6",
  navySoft: "#2A201D",
  moss: "#74D0B4",
  mossSoft: "#16291F",
  // Comparables, wherever they are drawn: the violet of the blue hour. (The
  // key is older than the colour.)
  forest: "#A08CE0",
  ochre: "#F0A24E",
  ochreSoft: "#312110",
  clay: "#EC7560",
  claySoft: "#331A14",
  slate: "#B5ABA0",
  slateSoft: "#2A201D",
} as const;

/** On cotton paper (.paper). Contrast there: ink 16.0, muted 9.3, label 6.4, moss 6.0, ochre 5.9, clay 6.3. */
export const SHEET = {
  ink: "#1A1A1A",
  inkMuted: "#4A4038",
  label: "#735412",
  moss: "#1F6A52",
  ochre: "#8A5200",
  clay: "#A3341A",
} as const;

export const SENTIMENT_STYLE: Record<VerdictSentiment, { fg: string; bg: string; label: string; symbol: string }> = {
  favorable: { fg: COLORS.moss, bg: COLORS.mossSoft, label: "Favorable", symbol: "●" },
  caution: { fg: COLORS.ochre, bg: COLORS.ochreSoft, label: "Worth watching", symbol: "◐" },
  unfavorable: { fg: COLORS.clay, bg: COLORS.claySoft, label: "Not favorable", symbol: "○" },
  neutral: { fg: COLORS.slate, bg: COLORS.slateSoft, label: "Insufficient data", symbol: "–" },
};
