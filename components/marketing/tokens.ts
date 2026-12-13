// components/marketing/tokens.ts
//
// Design tokens for the public marketing site only, measured directly from
// the reference design (evalative.lovable.app, the user's own prior build)
// via computed styles: a single-family sans (Archivo, weight 650-800 for
// headings), a navy/ivory base with indigo verdict accents and a gold
// highlight, sharp 2px corners, and alternating dark/light section
// backgrounds. Deliberately separate from lib/design-tokens.ts, which
// belongs to the dashboard (Task 9's navy/charcoal/emerald palette) --
// nothing here should be imported outside components/marketing/*.
export const MARKETING_COLORS = {
  // Section backgrounds, alternating light/dark down the page.
  navy: "#1A2230",
  navyHairline: "#1C2332",
  ivory: "#ECEEE8",
  // Card surfaces sit one shade lighter than the ivory page background.
  cardIvory: "#FAFAF6",
  // Body/heading text on light surfaces; same hex as `navy` so text and
  // dark-section backgrounds read as one consistent "ink" color.
  ink: "#1A2230",
  inkMuted: "#5C6573",
  hairlineOnLight: "#DADCD3",
  // Verdict badges, stamp borders, scenario-switcher accents.
  indigo: "#3A3F94",
  indigoSoft: "#E4E5F3",
  // Founding-member / Pro-tier highlight fill.
  gold: "#E6C878",
  // Decorative underline beneath key figures (verdict amounts).
  goldLine: "#E4C77A",
  white: "#FFFFFF",
} as const;

export const MARKETING_FONT = {
  sans: "var(--font-archivo)",
  mono: "var(--font-plex-mono)",
} as const;
