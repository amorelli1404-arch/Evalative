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
import type { VerdictSentiment } from "../../lib/design-tokens";

export const COLORS = {
  // Surfaces, darkest to lightest.
  canvas: "#14161A",
  paper: "#1A1D21",
  raised: "#22262B",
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
