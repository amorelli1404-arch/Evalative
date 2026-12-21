// components/marketing/motion/tokens.ts
//
// Motion tokens for the v2 homepage ("cinematic but calm").
// Source: research notes motion.md §5.1, with the build spec's change
// SCROLL.cinemaTrack = ["450svh", "360svh"] (build-spec §3.3, D3).
// The CSS mirror lives in app/globals.css (:root --ease-* / --dur-*), and
// tailwind.config.ts exposes ease-enter / ease-ui / ease-inout and
// duration-hover / duration-ui.
//
// Forbidden (motion.md §5.2): back / elastic / bounce eases, springs with
// overshoot, rotation, blur over 8px, char-by-char effects, scramble,
// magnetic or cursor-follow effects, horizontal scroll, sound.
//
// Plain data only: safe to import from server or client code.

/** Easing: one family. GSAP names for timelines, CSS curves for transitions. */
export const EASE = {
  enter: { gsap: "expo.out", css: "cubic-bezier(0.16, 1, 0.3, 1)" }, // media, text reveals (= old --ease-editorial)
  ui: { gsap: "quint.out", css: "cubic-bezier(0.23, 1, 0.32, 1)" }, // hover, tabs, menus (= MARKETING_MOTION.ease)
  inOut: { gsap: "power2.inOut", css: "cubic-bezier(0.65, 0, 0.35, 1)" }, // state swaps
  scrub: { gsap: "none", css: "linear" }, // anything tied 1:1 to scroll
  count: { gsap: "power3.out" }, // number roll (decelerates into the value)
} as const;

/** Durations in seconds (GSAP). CSS uses the same values in ms. */
export const DUR = {
  press: 0.12,
  hover: 0.2,
  ui: 0.32,
  theme: 0.6,
  text: 0.9, // one line rising out of its mask
  media: 1.4, // clip-path / mask reveal of a photo
  settle: 1.8, // inner photo scale 1.12 -> 1 (runs alongside media)
  count: 1.4,
  rule: 1.0, // hairline draw
} as const;

/** Stagger steps in seconds. Cap: stagger * (n - 1) <= maxTotal. */
export const STAGGER = { line: 0.08, item: 0.06, tag: 0.04, maxTotal: 0.48 } as const;

/** Amplitudes, [desktop, <=767px] where paired. */
export const DIST = {
  rise: [24, 16], // px, cards and paragraphs
  lineMask: 105, // yPercent, lines start fully below their mask
  photoScale: [1.12, 1.08], // start scale inside a photo reveal
  photoInset: ["inset(10% 6% 10% 6%)", "inset(6% 4% 6% 4%)"], // start clip of a photo reveal
  parallax: [6, 4], // percent of the frame height each way (image box is 100% + 2 x 6%)
  hoverLift: 1, // px
} as const;

export const SCROLL = {
  revealStart: "top 80%", // chapter intros fire once when the element's top passes 80% of the viewport
  mediaStart: "top 85%", // photo reveals, StaggerRise, RuleDraw, CountUp
  textStart: "top 75%", // standalone LineReveal
  stepStart: "top 55%", // StickySteps (step active while it spans the 55% line)
  scrubSmooth: 0.6, // ScrollTrigger scrub catch-up (s) for scrubbed scenes
  parallaxSmooth: true, // direct scrub for parallax (no lag)
  cinemaTrack: ["450svh", "360svh"], // [desktop, mobile]
  stepTrack: "70svh", // per StickySteps row (build-spec §1.1: 01 must scroll in <= 3 viewports)
  maxTrack: "450svh",
} as const;

/** Breakpoint below which the smaller amplitudes apply. */
export const MOBILE_QUERY = "(max-width: 767px)";

/** Every GSAP pattern is created inside gsap.matchMedia() under this query. */
export const MOTION_QUERY = "(prefers-reduced-motion: no-preference)";

/** stagger per item, capped so the whole group arrives within STAGGER.maxTotal. */
export function cappedStagger(step: number = STAGGER.item, maxTotal: number = STAGGER.maxTotal) {
  const maxIndex = Math.round(maxTotal / step);
  return (index: number) => Math.min(index, maxIndex) * step;
}
