// components/marketing/chapters/chapters.ts
//
// THE single source for the homepage chapters (build-spec §1, §6.1; the
// order is the owner's of 23 Dec 2026: who we are and the prices first, the
// drone tours last, because they are not what we sell yet).
// The chapter number ("01"), the count ("of 07"), the rail labels, the
// header chapter label, the mobile menu list and every opener's text all
// read from this array. Numbers come from ARRAY ORDER: to move a chapter,
// move its entry (and swap the wrapper in HomePageContent).
//
// Order: cover (hero, unnumbered) -> 01 independence -> 02 pricing
// -> 03 decisions (with the interactive sample, inner anchor #demo)
// -> 04 verdict -> 05 how-it-works -> 06 faq -> 07 tours.
//
// Honesty: every promise line here is true today. The tour is a
// computer-generated concept home with demo prices, never a real, scanned
// or American home; sample figures are always tagged.
//
// Plain data: safe to import from server or client code.

import { FOUNDING_LIST_CTA } from "../roadmapData";

export type ChapterId = "decisions" | "verdict" | "tours" | "how-it-works" | "independence" | "pricing" | "faq";
export type ChapterTheme = "ivory" | "white" | "ink";
/** One day: first light on the cover, the evening through the chapters, midnight at the end. */
export type ChapterHour = "dawn" | "ember" | "dusk" | "blue" | "night" | "deep" | "late" | "midnight";
export type ChapterLayout = "sticky" | "split" | "film" | "full" | "band";
export type ChapterTagTone = "sample" | "demo" | "soon" | "live";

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
  /** Where the primary action renders. "opener" (default) = inside ChapterIntro; "end" = the chapter's own closing block (tours' end card, the last page). */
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
    promise: "Look around for free today. Pro and Max aren't on sale yet, so nothing is charged.",
    theme: "ink",
    hour: "late",
    layout: "split",
    tags: [], // the promise says it, and the Pro and Max cards are tagged
    // One source of truth for the waitlist's name: "Join" only when the form can store an email (build-spec §1).
    cta: { label: FOUNDING_LIST_CTA, href: "#founding-list" },
  },
  {
    id: "decisions",
    name: "Choose your decision",
    promise: "Pick the one you're facing, answer one or two questions, and see the answer for our sample home. No account needed.",
    theme: "ink",
    hour: "dusk",
    layout: "sticky",
    tags: [{ tone: "live", text: "Three work today" }],
    // No opener CTA: the decision rows below it are the chapter's action (the inner anchor #demo is their card).
  },
  {
    id: "verdict",
    name: "See a sample verdict",
    promise: "A verdict gives you a clear answer, the number behind it, the reason, and what to do next.",
    theme: "ink",
    hour: "blue",
    layout: "split",
    tags: [], // the card below carries the "Sample data" tag, next to its figures
    // Opens SampleReportModal; the wrapper supplies onClick (rendered as a button).
    cta: { label: "Open the full sample report" },
  },
  {
    id: "how-it-works",
    name: "How it works",
    promise: "The answer comes from formulas, and you can see each step.",
    theme: "ink",
    hour: "night",
    layout: "split",
    tags: [
      { tone: "live", text: "Works on a sample home" },
      { tone: "soon", text: "Real data comes later" },
    ],
    cta: { label: "See it on the sample home", href: "#demo" },
  },
  {
    id: "faq",
    name: "FAQ",
    promise: "Straight answers about accuracy, data, plans and money.",
    theme: "ink",
    hour: "midnight",
    layout: "band",
    tags: [],
    // Rendered on the last page, right after the chapter (closing/LastPage.tsx).
    cta: { label: "Try the sample", href: "#demo" },
    ctaPlacement: "end",
  },
  {
    id: "tours",
    name: "Virtual drone tours",
    promise:
      "An extra we're trying out. Fly a virtual drone through a computer-generated concept home and see demo prices on the furniture. It has no effect on your verdict.",
    theme: "ink",
    hour: "midnight",
    layout: "film",
    tags: [
      { tone: "demo", text: "Demo, computer-generated home" },
    ],
    // Rendered in the ink end card (#tours-end) after the film, as a plain <a> (hard navigation).
    cta: { label: "Fly it yourself", href: "/tours?home=penthouse", plain: true },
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

/** Header/rail label, "04/07 · See a sample verdict". */
export function chapterLabel(id: ChapterId): string {
  return `${chapterNumber(id)}/${CHAPTER_COUNT_LABEL} · ${getChapter(id).name}`;
}

/** Type guard for ids read from the DOM (section ids, URL hashes). */
export function isChapterId(value: string | null | undefined): value is ChapterId {
  return Boolean(value) && CHAPTERS.some((c) => c.id === value);
}
