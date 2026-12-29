// components/marketing/chapters/chapters.ts
//
// THE single source for the homepage chapters: what Evalative is for first,
// then the dashboard, the 3D flight, the whole agency, the plan and the questions. The names are the menu's own (site-header/navItems.ts), so that a
// link and the place it leads to are called the same. The chapter number ("01"), the count ("of 06"), the rail labels, the
// header chapter label, the mobile menu list and every opener's text all
// read from this array. Numbers come from ARRAY ORDER: to move a chapter,
// move its entry (and swap the wrapper in HomePageContent).
//
// Order: cover (hero, unnumbered) -> 01 our-purpose -> 02 dashboard
// -> 03 flight -> 04 agency -> 05 pricing -> 06 faq.
//
// Wording: short, plain and sure of itself, spoken to the agent; the owner is
// "your client". Say what the dashboard does today, and nothing it can't do
// yet. Sample figures are always tagged. Results are comparative market
// analyses or estimates, never appraisals. The 3D flight is a showcase and no
// page of the dashboard: its text says so.
//
// Plain data: safe to import from server or client code.

import { PLAN_CUSTOM_LINE, PLAN_LINE } from "../../../lib/plan";

export type ChapterId = "our-purpose" | "dashboard" | "flight" | "agency" | "pricing" | "faq";
export type ChapterTheme = "ivory" | "white" | "ink";
/** One day: first light on the cover, the evening through the chapters, midnight at the end. */
export type ChapterHour = "dawn" | "ember" | "dusk" | "blue" | "night" | "deep" | "late" | "midnight";
export type ChapterLayout = "sticky" | "split" | "full" | "band";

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
}

export const CHAPTERS: readonly ChapterDef[] = [
  {
    id: "our-purpose",
    name: "Our purpose",
    promise: "We help real estate agencies explain every price with proof, and keep track of every client.",
    theme: "ink",
    hour: "deep",
    layout: "split",
  },
  {
    id: "dashboard",
    name: "The dashboard",
    promise: "Your agents work on these pages. They come from the sample dashboard, which you can open now without an account.",
    theme: "ink",
    hour: "blue",
    layout: "split",
  },
  {
    id: "flight",
    name: "The 3D flight",
    promise: "Fly through a furnished home in 3D and see what is in it. The home and its prices are samples. This is a showcase, not a page of the dashboard.",
    theme: "ink",
    hour: "dusk",
    layout: "full",
  },
  {
    id: "agency",
    name: "For your agency",
    promise: "Your agents work from the same clients, listings and valuations.",
    theme: "ink",
    hour: "night",
    layout: "full",
  },
  {
    id: "pricing",
    name: "Pricing",
    promise: `${PLAN_LINE}. ${PLAN_CUSTOM_LINE}. Everything is included.`,
    theme: "ink",
    hour: "late",
    layout: "split",
  },
  {
    id: "faq",
    name: "Questions",
    promise: "Press a question to read the answer.",
    theme: "ink",
    hour: "midnight",
    layout: "band",
  },
];

const pad2 = (n: number) => String(n).padStart(2, "0");

/** Two-digit count, "06". */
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

/** Header/rail label, "02/06 · The dashboard". */
export function chapterLabel(id: ChapterId): string {
  return `${chapterNumber(id)}/${CHAPTER_COUNT_LABEL} · ${getChapter(id).name}`;
}

/** Type guard for ids read from the DOM (section ids, URL hashes). */
export function isChapterId(value: string | null | undefined): value is ChapterId {
  return Boolean(value) && CHAPTERS.some((c) => c.id === value);
}
