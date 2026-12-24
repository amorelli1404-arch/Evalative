// components/marketing/chapters/chapters.ts
//
// THE single source for the homepage chapters (build-spec §1, §6.1; the
// order is the owner's of 23 Dec 2026: who we are and the prices first, then
// the product: a decision, the dashboard, and the 3D flight).
// The chapter number ("01"), the count ("of 07"), the rail labels, the
// header chapter label, the mobile menu list and every opener's text all
// read from this array. Numbers come from ARRAY ORDER: to move a chapter,
// move its entry (and swap the wrapper in HomePageContent).
//
// Order: cover (hero, unnumbered) -> 01 independence -> 02 pricing
// -> 03 decisions (with the sample answers, inner anchor #demo)
// -> 04 dashboard -> 05 flight -> 06 how-it-works -> 07 faq.
//
// Wording: short, plain and sure of itself. Say what the product does today,
// and nothing it can't do yet. Every promise line here is true. The flight
// goes through a demo home with demo prices, never somebody's real home;
// sample figures are always tagged.
//
// Plain data: safe to import from server or client code.

export type ChapterId = "decisions" | "dashboard" | "flight" | "how-it-works" | "independence" | "pricing" | "faq";
export type ChapterTheme = "ivory" | "white" | "ink";
/** One day: first light on the cover, the evening through the chapters, midnight at the end. */
export type ChapterHour = "dawn" | "ember" | "dusk" | "blue" | "night" | "deep" | "late" | "midnight";
export type ChapterLayout = "sticky" | "split" | "full" | "band";
export type ChapterTagTone = "sample" | "demo" | "live";

export interface ChapterDef {
  id: ChapterId;
  /** h2 text = rail label = header label. */
  name: string;
  /** "What you do here" line under the h2. */
  promise: string;
  /** Dark or light, for the text, the header and the rail. */
  theme: ChapterTheme;
  /** The hour of the evening: the chapter's colour (evening.css). */
  hour: ChapterHour;
  layout: ChapterLayout;
  /** StatusTag(s) on the opener. `text` overrides the tone's default label. */
  tags: { tone: ChapterTagTone; text?: string }[];
  /** The chapter's one primary action. onClick is supplied by the chapter wrapper. */
  cta?: { label: string; href?: string; plain?: boolean };
  /** Where the primary action renders. "opener" (default) = inside ChapterIntro; "end" = the chapter's own closing block (the last page). */
  ctaPlacement?: "opener" | "end";
}

export const CHAPTERS: readonly ChapterDef[] = [
  {
    id: "independence",
    name: "About Evalative",
    promise: "We help you compare your choices. We take no commissions and no referral fees.",
    theme: "ink",
    hour: "deep",
    layout: "full",
    tags: [],
    cta: { label: "See the prices", href: "#pricing" },
  },
  {
    id: "pricing",
    name: "Plans and pricing",
    promise: "Every plan is free to try. No account or credit card needed.",
    theme: "ink",
    hour: "late",
    layout: "split",
    tags: [], // the promise says it, and every plan is tagged
    // No opener CTA: the plans below carry the buttons.
  },
  {
    id: "decisions",
    name: "Pick a question",
    promise: "See the answer for our sample home, with the reason and the math.",
    theme: "ink",
    hour: "dusk",
    layout: "sticky",
    tags: [],
    // No opener CTA: the decision rows below it are the chapter's action (the inner anchor #demo is their card).
  },
  {
    id: "dashboard",
    name: "See your dashboard",
    promise: "A dashboard keeps it all in one place: your answer, your monthly costs, and a report you can print.",
    theme: "ink",
    hour: "blue",
    layout: "split",
    tags: [], // the sheet below carries the "Sample home" tag, next to its figures
    // The button into the dashboard is at the foot of the sheet.
  },
  {
    id: "flight",
    name: "Fly through a home",
    promise: "Move through a home in 3D, just for fun. Price tags show what each piece of furniture costs, and the total adds up as you go.",
    theme: "ink",
    hour: "night",
    layout: "full",
    tags: [{ tone: "demo", text: "Demo home, demo prices" }],
    // The large button between the name and the promise (ChFlight), a plain <a> (hard navigation).
    cta: { label: "Start the flight", href: "/flight", plain: true },
    ctaPlacement: "end",
  },
  {
    id: "how-it-works",
    name: "How it works",
    promise: "You give us the numbers. We do the math. You get a clear answer.",
    theme: "ink",
    hour: "night",
    layout: "split",
    tags: [],
    cta: { label: "Try it on the sample home", href: "#demo" },
  },
  {
    id: "faq",
    name: "Questions",
    promise: "Press a question to read the answer.",
    theme: "ink",
    hour: "midnight",
    layout: "band",
    tags: [],
    // Rendered on the last page, right after the chapter (closing/LastPage.tsx).
    cta: { label: "Open the sample dashboard", href: "/demo-dashboard-max?view=capital_decision" },
    ctaPlacement: "end",
  },
];

const pad2 = (n: number) => String(n).padStart(2, "0");

/** Two-digit count, "07". */
export const CHAPTER_COUNT_LABEL: string = pad2(CHAPTERS.length);

/** Zero-based position in CHAPTERS (-1 if unknown). */
export function chapterIndex(id: ChapterId): number {
  return CHAPTERS.findIndex((c) => c.id === id);
}

/** Two-digit chapter number from array order, "03". */
export const chapterNumber = (id: ChapterId): string => pad2(chapterIndex(id) + 1);

/** The chapter's definition. Throws on an unknown id (a programming error). */
export function getChapter(id: ChapterId): ChapterDef {
  const def = CHAPTERS.find((c) => c.id === id);
  if (!def) throw new Error(`Unknown chapter id: ${id}`);
  return def;
}

/** Screen-reader prefix for the h2, "Chapter 3: " (no leading zero). */
export function chapterSrPrefix(id: ChapterId): string {
  return `Chapter ${chapterIndex(id) + 1}: `;
}

/** Header/rail label, "04/07 · See your dashboard". */
export function chapterLabel(id: ChapterId): string {
  return `${chapterNumber(id)}/${CHAPTER_COUNT_LABEL} · ${getChapter(id).name}`;
}

/** Type guard for ids read from the DOM (section ids, URL hashes). */
export function isChapterId(value: string | null | undefined): value is ChapterId {
  return Boolean(value) && CHAPTERS.some((c) => c.id === value);
}
