// components/marketing/chapters/chapters.ts
//
// THE single source for the homepage chapters (build-spec §1, §6.1, and the
// OWNER FINAL DECISIONS of 18 Dec 2026, which put the drone tour first).
// The chapter number ("01"), the count ("of 07"), the rail labels, the
// header chapter label, the mobile menu list and every opener's text all
// read from this array. Numbers come from ARRAY ORDER: to move a chapter,
// move its entry (and swap the wrapper in HomePageContent).
//
// Order: cover (hero, unnumbered) -> 01 tours -> 02 decisions (with the
// interactive sample, inner anchor #demo) -> 03 verdict -> 04 how-it-works
// -> 05 independence -> 06 pricing -> 07 faq.
//
// Honesty: every promise line here is true today. The tour is a
// computer-generated concept home with demo prices, never a real, scanned
// or American home; sample figures are always tagged.
//
// Plain data: safe to import from server or client code.

import type { PhotoKey } from "./photos";
import { FOUNDING_LIST_CTA } from "../roadmapData";

export type ChapterId = "decisions" | "verdict" | "tours" | "how-it-works" | "independence" | "pricing" | "faq";
export type ChapterTheme = "ivory" | "white" | "ink";
/** From the sunset on the cover to first light in the footer. */
export type ChapterHour = "ember" | "dusk" | "blue" | "night" | "deep" | "late" | "dawn";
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
  /** Opening photo (photos.ts, WP-B). 02 decisions uses three photos; this is the first. 01 tours has none (the film is its picture). */
  photo?: PhotoKey;
  /** StatusTag(s) on the opener. `text` overrides the tone's default label. */
  tags: { tone: ChapterTagTone; text?: string }[];
  /** The chapter's one primary action. onClick is supplied by the chapter wrapper. */
  cta?: { label: string; href?: string; plain?: boolean };
  /** Where the primary action renders. "opener" (default) = inside ChapterIntro; "end" = the chapter's own closing block (01 end card, 07 closing band). */
  ctaPlacement?: "opener" | "end";
}


export const CHAPTERS: readonly ChapterDef[] = [
  {
    id: "tours",
    name: "Virtual drone tours",
    promise:
      "Fly a virtual drone through a computer-generated concept home and watch demo prices land on the furniture. A preview feature, separate from your verdict.",
    theme: "ink",
    hour: "ember",
    layout: "film",
    tags: [
      { tone: "demo", text: "Demo, computer-generated home" },
    ],
    // Rendered in the ink end card (#tours-end) after the film, as a plain <a> (hard navigation).
    cta: { label: "Fly it yourself", href: "/tours?home=penthouse", plain: true },
    ctaPlacement: "end",
  },
  {
    id: "decisions",
    name: "Choose your decision",
    promise: "Pick the one you're facing, answer one or two questions, and read a sample verdict right here. No account needed.",
    theme: "ink",
    hour: "dusk",
    layout: "sticky",
    photo: "kitchen",
    tags: [{ tone: "live", text: "Three work today" }],
    // No opener CTA: the decision rows below it are the chapter's action (the inner anchor #demo is their card).
  },
  {
    id: "verdict",
    name: "Get your verdict",
    promise: "Read the four-part card: the verdict, the number behind it, the reason and your next step.",
    theme: "ink",
    hour: "blue",
    layout: "split",
    photo: "facade",
    tags: [], // the card below carries the "Sample data" tag, next to its figures
    // Opens SampleReportModal; the wrapper supplies onClick (rendered as a button).
    cta: { label: "Open the full sample report" },
  },
  {
    id: "how-it-works",
    name: "How it works",
    promise: "Formulas compute every number. In the live version, AI will only write the words around them.",
    theme: "ink",
    hour: "night",
    layout: "split",
    photo: "city",
    tags: [
      { tone: "live", text: "Formulas work today" },
      { tone: "soon", text: "Live data coming next" },
    ],
    cta: { label: "See it on the sample home", href: "#demo" },
  },
  {
    id: "independence",
    name: "Independent by design",
    promise: "No commissions and no referral fees.",
    theme: "ink",
    hour: "deep",
    layout: "full",
    photo: "independence",
    tags: [],
    cta: { label: "Compare plans", href: "#pricing" },
  },
  {
    id: "pricing",
    name: "Plans and pricing",
    promise: "Free works today on the sample home. Pro and Max aren't on sale yet; nothing is charged.",
    theme: "ink",
    hour: "late",
    layout: "split",
    photo: "lakeHouse",
    tags: [], // the promise says it, and the Pro and Max cards are tagged
    // One source of truth with 07's closing band: "Join" only when the form can store an email (build-spec §1).
    cta: { label: FOUNDING_LIST_CTA, href: "#founding-list" },
  },
  {
    id: "faq",
    name: "FAQ",
    promise: "Straight answers about accuracy, AI, data and money.",
    theme: "ivory",
    hour: "dawn",
    layout: "band",
    photo: "dawn",
    tags: [],
    // Rendered in the closing CTA band at the end of the chapter.
    cta: { label: "Try the sample", href: "#demo" },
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

/** Header/rail label, "03/07 · Get your verdict". */
export function chapterLabel(id: ChapterId): string {
  return `${chapterNumber(id)}/${CHAPTER_COUNT_LABEL} · ${getChapter(id).name}`;
}

/** Type guard for ids read from the DOM (section ids, URL hashes). */
export function isChapterId(value: string | null | undefined): value is ChapterId {
  return Boolean(value) && CHAPTERS.some((c) => c.id === value);
}
