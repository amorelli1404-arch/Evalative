// components/marketing/chapters/chapters.ts
//
// THE single source for the homepage chapters (build-spec §1, §6.1; the
// order is the owner's of 23 Dec 2026: who we are and the prices first, then
// the product: a decision, the dashboard, and how it works in 3D).
// The chapter number ("01"), the count ("of 07"), the rail labels, the
// header chapter label, the mobile menu list and every opener's text all
// read from this array. Numbers come from ARRAY ORDER: to move a chapter,
// move its entry (and swap the wrapper in HomePageContent).
//
// Order: cover (hero, unnumbered) -> 01 independence -> 02 pricing
// -> 03 decisions (with the sample answers, inner anchor #demo)
// -> 04 dashboard -> 05 tours -> 06 how-it-works -> 07 faq.
//
// Wording: short, plain and sure of itself. Say what the product does today,
// and nothing it can't do yet. Every promise line here is true. The tour is a
// computer-generated concept home with demo prices, never a real, scanned
// or American home; sample figures are always tagged.
//
// Plain data: safe to import from server or client code.

export type ChapterId = "decisions" | "dashboard" | "tours" | "how-it-works" | "independence" | "pricing" | "faq";
export type ChapterTheme = "ivory" | "white" | "ink";
/** One day: first light on the cover, the evening through the chapters, midnight at the end. */
export type ChapterHour = "dawn" | "ember" | "dusk" | "blue" | "night" | "deep" | "late" | "midnight";
export type ChapterLayout = "sticky" | "split" | "film" | "full" | "band";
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
    promise: "A second opinion on your home. We take no commissions and no referral fees.",
    theme: "ink",
    hour: "deep",
    layout: "full",
    tags: [],
    cta: { label: "Compare plans", href: "#pricing" },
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
    name: "Choose your decision",
    promise: "Pick a question and see the answer for our sample home, with the reason and the math.",
    theme: "ink",
    hour: "dusk",
    layout: "sticky",
    tags: [],
    // No opener CTA: the decision rows below it are the chapter's action (the inner anchor #demo is their card).
  },
  {
    id: "dashboard",
    name: "See your dashboard",
    promise: "One place for your home: a clear answer, your monthly costs, and a report you can print.",
    theme: "ink",
    hour: "blue",
    layout: "split",
    tags: [], // the sheet below carries the "Sample home" tag, next to its figures
    // The button into the dashboard is at the foot of the sheet.
  },
  {
    id: "tours",
    name: "See it in 3D",
    promise: "Walk through a 3D home and watch the total add up, one price at a time. Your dashboard adds up your monthly costs the same way.",
    theme: "ink",
    hour: "night",
    layout: "film",
    tags: [{ tone: "demo", text: "Demo, computer-generated home" }],
    // Rendered after the film (#tours-end), as a plain <a> (hard navigation).
    cta: { label: "Walk through it yourself", href: "/tours?home=penthouse", plain: true },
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
    name: "FAQ",
    promise: "Straight answers, in plain English.",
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
