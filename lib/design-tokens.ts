// lib/design-tokens.ts
//
// SITE is the look of the public pages. COLORS is what the disclaimer and the
// dashboards' printouts still use. (The dashboards' dark side:
// components/dashboard/theme.ts, same keys.)
//
// Contrast on `paper`: ink 16.0:1, inkMuted 9.3:1, moss 6.0:1, ochre 5.9:1,
// clay 6.3:1, slate 6.7:1. `gold` is metal, for fills and lines, never for text.
export const SITE = {
  ground: "#F5F7FA",
  surface: "#FFFFFF",
  text: "#172B4D",
  muted: "#4A5B76",
  accent: "#176B70",
  accentDark: "#10555A",
  line: "#DCE2E8",
  /** Edges of fields and outlined buttons: at least 3:1 on white. */
  fieldLine: "#7A8699",
  focus: "#2F6FDE",
  success: "#1E7045",
  warning: "#8A5200",
  error: "#B3261E",
  /** Controls. */
  radius: "8px",
  /** Panels. */
  radiusLarge: "12px",
  shadow: "0 8px 24px -12px rgb(23 43 77 / 0.22)",
} as const;

export const COLORS = {
  paper: "#FBF5E9",
  ink: "#1A1A1A",
  inkMuted: "#4A4038",
  hairline: "#DDCDAE",
  // The dark accent (the old navy): selection and filled controls.
  navy: "#2A1A12",
  navySoft: "#F1E6D0",
  gold: "#D4AF37",
  goldSoft: "#F5EBD2",
  // Verdicts. The word always stands next to the colour.
  moss: "#1F6A52",
  mossSoft: "#E3EFE4",
  ochre: "#8A5200",
  ochreSoft: "#F8E7CB",
  clay: "#A3341A",
  claySoft: "#F9E1D6",
  slate: "#5E554C",
  slateSoft: "#EEE5D5",
} as const;

export const FONT_FAMILY = {
  /** The letters of the logo: headings and large figures, 28px and up. */
  display: "var(--font-cormorant)",
  body: "var(--font-montserrat)",
  // Figures. No typewriter: Montserrat's tabular figures (the workspace sets
  // font-variant-numeric once, on .ws-root).
  mono: "var(--font-montserrat)",
} as const;

export type VerdictSentiment = "favorable" | "caution" | "unfavorable" | "neutral";

import type { Verdict } from "./types";

export const VERDICT_SENTIMENT: Record<Verdict, VerdictSentiment> = {
  renovate_now: "favorable",
  rent_out: "favorable",
  buy: "favorable",
  refinance_now: "favorable",
  wait: "caution",
  hold: "caution",
  continue_renting: "caution",
  refinance_wait: "caution",
  not_worth_it: "unfavorable",
  sell: "unfavorable",
  insufficient_data: "neutral",
};

export const SENTIMENT_STYLE: Record<VerdictSentiment, { fg: string; bg: string; label: string; symbol: string }> = {
  favorable: { fg: COLORS.moss, bg: COLORS.mossSoft, label: "Favorable", symbol: "●" },
  caution: { fg: COLORS.ochre, bg: COLORS.ochreSoft, label: "Worth watching", symbol: "◐" },
  unfavorable: { fg: COLORS.clay, bg: COLORS.claySoft, label: "Not favorable", symbol: "○" },
  neutral: { fg: COLORS.slate, bg: COLORS.slateSoft, label: "Insufficient data", symbol: "–" },
};

export const VERDICT_LABEL: Record<Verdict, string> = {
  renovate_now: "Renovate now",
  wait: "Wait and monitor",
  not_worth_it: "Not worth it right now",
  sell: "Selling looks favorable",
  rent_out: "Renting it out looks favorable",
  hold: "No clear advantage either way",
  buy: "Buying looks favorable",
  continue_renting: "Renting looks favorable for now",
  refinance_now: "Refinance now",
  refinance_wait: "Wait to refinance",
  insufficient_data: "Not enough data yet",
};

export const KEY_DRIVER_LABEL: Record<string, string> = {
  local_market_outpacing_national_recoup: "Your local market is appreciating faster than average",
  strong_national_recoup_category: "This project type recoups well on average nationally",
  material_costs_declining: "Material costs are trending down",
  moderate_recoup_stable_costs: "Solid return with stable costs",
  recoup_below_cost_threshold: "This project won't return its full cost right now",
  rent_vs_sell_within_margin: "Renting and selling come out roughly even",
  rental_cash_flow_plus_appreciation_favors_holding: "Rental income plus appreciation favors holding",
  reinvested_sale_proceeds_outperform_rental_path: "Selling and reinvesting the proceeds comes out ahead",
  buying_total_cost_favorable_over_holding_period: "Buying costs less than renting over this timeframe",
  renting_total_cost_favorable_or_comparable: "Renting costs less or about the same over this timeframe",
  breakeven_within_typical_holding_period: "You'd break even on closing costs within a typical stay",
  breakeven_exceeds_typical_holding_period: "It would take longer than usual to break even",
  rate_improvement_below_threshold: "Current rates aren't enough lower to make this worth modeling",
  no_positive_monthly_savings: "This wouldn't lower your monthly payment",
  missing_avm_value: "We don't have a current value estimate for this property yet",
  missing_current_mortgage_data: "We don't have your current mortgage details yet",
  unsupported_renovation_category: "We don't yet support evaluations for this project type",
};
