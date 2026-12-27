// components/marketing/chapters/chapters.ts
//
// THE single source for the homepage chapters. The chapter number ("01"), the
// count ("of 04"), the rail labels, the header chapter label, the mobile menu
// list and every opener's text all read from this array. Numbers come from
// ARRAY ORDER: to move a chapter, move its entry (and swap the wrapper in
// HomePageContent).
//
// Five sections since 27 Dec 2026, so that anyone who comes here for the first
// time understands it by reading on: the cover (hero, unnumbered)
// -> 01 independence, what Evalative is, how it works and why to trust it
//    (inner anchors #how-it-works and #compare)
// -> 02 decisions (with the sample answers, inner anchor #demo)
// -> 03 flight
// -> 04 pricing, with the questions below the plans (inner anchors #faq and
//    #works-today).
// The pictures of the dashboard and the sums behind the three steps are on
// /about (#dashboard, #how-it-works).
//
// Wording: short, plain and sure of itself. Say what the product does today,
// and nothing it can't do yet. Every promise line here is true. The flight
// goes through a demo home with demo prices, never somebody's real home;
// sample figures are always tagged.
//
// Plain data: safe to import from server or client code.

export type ChapterId = "independence" | "decisions" | "flight" | "pricing";
export type ChapterTheme = "ivory" | "white" | "ink";
/** One day: first light on the cover, the evening through the chapters, midnight at the end. */
export type ChapterHour = "dawn" | "ember" | "dusk" | "blue" | "night" | "deep" | "late" | "midnight";
export type ChapterLayout = "sticky" | "split" | "full" | "band";
export type ChapterTagTone = "sample" | "demo" | "live";

export interface ChapterDef {
  id: ChapterId;
  /** h2 text = rail label = header label. */
  name: string;
  /** The text under the h2. */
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
  /** Where the primary action renders. "opener" (default) = inside ChapterIntro; "end" = placed by the chapter itself. */
  ctaPlacement?: "opener" | "end";
}

export const CHAPTERS: readonly ChapterDef[] = [
  {
    id: "independence",
    name: "About Evalative",
    promise:
      "Renovate it, sell it, rent it out, or buy one? Each choice costs you money and can bring some back. We add it all up, show you which choice leaves you better off, and show you the math.",
    theme: "ink",
    hour: "deep",
    layout: "full",
    tags: [],
    // No action: one reads on. The tour stands beside the three steps (independence/Steps.tsx).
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
    id: "pricing",
    name: "Plans and pricing",
    promise: "Every plan is free to try. No account or credit card needed.",
    theme: "ink",
    hour: "late",
    layout: "split",
    tags: [], // the promise says it, and every plan is tagged
    // No opener CTA: the plans below carry the buttons.
  },
];

const pad2 = (n: number) => String(n).padStart(2, "0");

/** Two-digit count, "04". */
export const CHAPTER_COUNT_LABEL: string = pad2(CHAPTERS.length);

/** Zero-based position in CHAPTERS (-1 if unknown). */
export function chapterIndex(id: ChapterId): number {
  return CHAPTERS.findIndex((c) => c.id === id);
}

/** Two-digit chapter number from array order, "02". */
export const chapterNumber = (id: ChapterId): string => pad2(chapterIndex(id) + 1);

/** The chapter's definition. Throws on an unknown id (a programming error). */
export function getChapter(id: ChapterId): ChapterDef {
  const def = CHAPTERS.find((c) => c.id === id);
  if (!def) throw new Error(`Unknown chapter id: ${id}`);
  return def;
}

/** Screen-reader prefix for the h2, "Chapter 2: " (no leading zero). */
export function chapterSrPrefix(id: ChapterId): string {
  return `Chapter ${chapterIndex(id) + 1}: `;
}

/** Header/rail label, "02/04 · Pick a question". */
export function chapterLabel(id: ChapterId): string {
  return `${chapterNumber(id)}/${CHAPTER_COUNT_LABEL} · ${getChapter(id).name}`;
}

/** Type guard for ids read from the DOM (section ids, URL hashes). */
export function isChapterId(value: string | null | undefined): value is ChapterId {
  return Boolean(value) && CHAPTERS.some((c) => c.id === value);
}
