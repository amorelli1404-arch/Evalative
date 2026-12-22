// components/marketing/tokens.ts
//
// Design tokens for the public marketing site (components/marketing/*).
// Brand: white, ink #1A1A1A, gold #D4AF37 and the logo's navy #152466, set in
// Cormorant Garamond (the logo's own letters, headings) and Montserrat (text).
//
// Contrast (WCAG 2.2, computed): ink on white 17.4:1, inkMuted on white
// 6.5:1, gold on ink 8.3:1. Brand gold on white is only 2.1:1, so gold is
// used on white for fills, rules and icons only; text in gold on a light
// background uses goldText (5.0:1).
//
// The three muted text colours read a CSS variable first: over a chapter photo
// (.chapter--photo, .photo-tones in globals.css) they step up to a stronger
// value so text on the see-through veil keeps 4.5:1.
//
// The key names are kept from the previous palette so every marketing
// component keeps compiling; `navy` now means "the dark surface".
export const MARKETING_COLORS = {
  // Dark surfaces (hero, statement sections, footer band).
  navy: "#1A1A1A",
  navyHairline: "#2E2E2E",
  // Light surfaces: warm off-white alternates with pure white.
  ivory: "#F8F6F1",
  cardIvory: "#FFFFFF",
  ink: "#1A1A1A",
  inkMuted: "var(--mk-ink-muted, #5E5E5E)",
  hairlineOnLight: "#E4E0D6",
  // Accents. `indigo` is the old name for "verdict accent" and now maps to
  // the accessible text gold so badges and rings stay on brand.
  indigo: "#7A5F12",
  indigoSoft: "#F5EEDB",
  gold: "#D4AF37",
  goldLine: "#D4AF37",
  goldText: "var(--mk-gold-text, #7A5F12)",
  inputBorder: "#8A8A8A", // 3.4:1 on white, meets the 3:1 non-text contrast rule for form fields
  goldSoft: "#F5EEDB",
  // On dark surfaces.
  onDark: "#F7F5EF",
  onDarkMuted: "var(--mk-on-dark-muted, #A3A3A3)",
  white: "#FFFFFF",
} as const;

export const MARKETING_FONT = {
  /** The letters of the logo. From 28px up only, weight 500, and never through the `font` shorthand (evening.css). */
  display: "var(--font-cormorant)",
  sans: "var(--font-montserrat)",
  mono: "var(--font-plex-mono)",
} as const;

// Motion: one easing family, exits faster than entrances. `ease` is the UI
// curve (hover, tabs, menus); `enter` is the reveal curve for media and
// text. Full token set: components/marketing/motion/tokens.ts.
export const MARKETING_MOTION = {
  ease: "cubic-bezier(0.23, 1, 0.32, 1)",
  enter: "cubic-bezier(0.16, 1, 0.3, 1)",
  enterMs: 700,
  exitMs: 240,
  pressMs: 160,
} as const;
