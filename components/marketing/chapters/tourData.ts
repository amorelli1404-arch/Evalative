// components/marketing/chapters/tourData.ts
//
// Data for chapter 05, "See it in 3D" (build-spec §2). The film shows, in a
// 3D home, what the dashboard does: one price at a time, then the total (the
// owner's idea of 23 Dec 2026). It is the same sum, not the same home.
//
// The film is OUR render of "Residence | A Place That Never Existed" by
// Gezin Studio (SuperSplat 79758e9e, CC BY 4.0): a COMPUTER-GENERATED
// concept home, not a real, scanned or American home. Every price in it is
// a demo value from the /tours demo (public/tours/tours.html, home id
// "penthouse"). Copy rule for the chapter's own text: never "scan", "real
// home", "American home" or "live" (the credit line may use the scene's
// title).
//
// Two cuts, two totals (review fix R1). The portrait file was captured with
// a narrower field of view, so fewer tags appear in it:
//   landscape (tour-desktop-v1.*): 11 pieces, $65,900
//   portrait  (tour-mobile-v1.*):  10 pieces, $63,000 (no walnut lounge
//                                  chair; olive tree and lamp swap order)
// Every figure on screen comes from the table of the file actually shown.
// Stills mode and static mode show the landscape stills, so they use the
// landscape table.
//
// lib/tourData.test.ts recomputes both tables, the stills' tags and the
// totals from the capture JSONs (lib/__fixtures__/tour/) and the penthouse
// item values in tours.html, and fails if this file disagrees.
//
// Plain data and pure functions: safe to import from server or client code
// and from vitest (no aliases, no React).

/* ------------------------------------------------------------------ */
/* Scene, licence and links                                            */
/* ------------------------------------------------------------------ */

export const TOUR_SCENE = {
  id: "79758e9e",
  title: "Residence | A Place That Never Existed",
  creator: "Gezin Studio",
  url: "https://superspl.at/scene/79758e9e",
  urlLabel: "superspl.at/scene/79758e9e",
  licence: "CC BY 4.0",
  licenceUrl: "https://creativecommons.org/licenses/by/4.0/",
} as const;

/** The live /tours demo opened on this home. Plain <a> (hard navigation): /tours is a rewrite to a static page. */
export const TOUR_DEMO_HREF = "/tours?home=penthouse";

/* ------------------------------------------------------------------ */
/* Media (public/media/tour, all names versioned -v1, cached immutable) */
/* ------------------------------------------------------------------ */

export type TourCut = "landscape" | "portrait";

/** Portrait files and the portrait layout: tall screens and anything under 900px wide. Decided once per mount. */
export const PORTRAIT_QUERY = "(max-aspect-ratio: 4/5), (max-width: 899px)";

/** canPlayType() string for the HEVC files (tagged hvc1, level 93). */
export const HEVC_TYPE = 'video/mp4; codecs="hvc1.1.6.L93.B0"';

export const TOUR_MEDIA: Record<TourCut, { hevc: string; h264: string; poster: { src: string; width: number; height: number } }> = {
  landscape: {
    hevc: "/media/tour/tour-desktop-v1.hevc.mp4", // 3.16 MB
    h264: "/media/tour/tour-desktop-v1.h264.mp4", // 3.76 MB
    poster: { src: "/media/tour/tour-poster-desktop-v1.webp", width: 1600, height: 900 },
  },
  portrait: {
    hevc: "/media/tour/tour-mobile-v1.hevc.mp4", // 2.26 MB
    h264: "/media/tour/tour-mobile-v1.h264.mp4", // 2.36 MB
    poster: { src: "/media/tour/tour-poster-mobile-v1.webp", width: 720, height: 1280 },
  },
};

/* ------------------------------------------------------------------ */
/* Timing                                                              */
/* ------------------------------------------------------------------ */

/** Both clips: 375 frames at 30 fps = 12.5 s, no audio, GOP 4. */
export const TOUR_FPS = 30;
export const TOUR_FRAMES = 375;
export const TOUR_DURATION = TOUR_FRAMES / TOUR_FPS;
/** Safari can show a blank frame at the exact end, so the scrub stops this far short of it. */
export const TOUR_END_GUARD = 0.04;

/**
 * Scroll progress p (0-1 through the track) -> video seconds, through these
 * points and clamped outside them (build-spec §2.3).
 * 0 -> 0.14 is the window opening (poster in the inset frame growing to
 * full-bleed; about half a screen of scroll, so one flick cannot skip it).
 * The 6.0-7.7 s stretch (the smeared view through the windows) gets half
 * the scroll weight. The last point is duration - 0.04.
 */
export const TIME_MAP: readonly (readonly [p: number, v: number])[] = [
  [0.14, 0],
  [0.543, 6.0],
  [0.601, 7.7],
  [0.92, TOUR_DURATION - TOUR_END_GUARD],
];

/** p at which the window has opened and the film starts. */
export const WINDOW_OPEN_END = TIME_MAP[0][0];
/** p at which the film holds its last frame and the end card shows. */
export const FILM_END = TIME_MAP[TIME_MAP.length - 1][0];

/**
 * A curve through the points of the map. Straight lines between them would
 * change the speed of the flight at each point from one picture to the next.
 * The harmonic mean of the two slopes at a point keeps the curve rising: the
 * film never runs backwards between two points.
 */
export function videoTimeAt(p: number, map: readonly (readonly [number, number])[] = TIME_MAP): number {
  const last = map.length - 1;
  if (p <= map[0][0]) return map[0][1];
  if (p >= map[last][0]) return map[last][1];
  const i = map.findIndex(([end]) => p < end) - 1;
  const slope = (k: number) => (map[k + 1][1] - map[k][1]) / (map[k + 1][0] - map[k][0]);
  const speedAt = (k: number) => {
    if (k === 0) return slope(0);
    if (k === last) return slope(last - 1);
    return (2 * slope(k - 1) * slope(k)) / (slope(k - 1) + slope(k));
  };
  const [p0, v0] = map[i];
  const [p1, v1] = map[i + 1];
  const t = (p - p0) / (p1 - p0);
  const s = 1 - t;
  return v0 * (1 + 2 * t) * s * s + v1 * (3 - 2 * t) * t * t + (p1 - p0) * t * s * (speedAt(i) * s - speedAt(i + 1) * t);
}

/* ------------------------------------------------------------------ */
/* Rooms (same times in both cuts: same camera path)                   */
/* ------------------------------------------------------------------ */

export type TourRoomId = "living" | "lounge" | "dining" | "kitchen";

/** Room changes in video seconds, from the tour's own path maths (drone-showcase.md §3.3). */
export const ROOMS: readonly { id: TourRoomId; name: string; at: number }[] = [
  { id: "living", name: "Living room", at: 0 },
  { id: "lounge", name: "Window lounge", at: 5.0 },
  { id: "dining", name: "Dining", at: 7.5 },
  { id: "kitchen", name: "Kitchen", at: 11.38 },
];

export function roomIndexAt(v: number): number {
  let index = 0;
  ROOMS.forEach((room, i) => {
    if (v >= room.at) index = i;
  });
  return index;
}

/* ------------------------------------------------------------------ */
/* Demo prices and the running total                                   */
/* ------------------------------------------------------------------ */

/** Demo values of the pieces tagged in the film (penthouse items in tours.html; the bedroom is not in the cut). */
export const TOUR_ITEM_VALUES = {
  "Marble coffee table": 3800,
  "Cinema TV and media wall": 7900,
  "Green accent chair": 1750,
  "Italian leather sofa": 12400,
  "Walnut lounge chair": 2900,
  "Brass arc floor lamp": 1300,
  "Potted olive tree": 950,
  "Dining table and 6 chairs": 9600,
  "Brass globe chandelier": 4200,
  "Framed art print": 2600,
  "Stone kitchen island": 18500,
} as const;

export type TourItem = keyof typeof TOUR_ITEM_VALUES;

export interface TotalStep {
  /** First frame on which the tag shows (0-based). The step applies once the shown frame is >= this. */
  frame: number;
  /** frame / fps, rounded to 2 decimals (for reading; the code compares frames). */
  t: number;
  item: TourItem;
  value: number;
  /** Running total after this piece. */
  total: number;
}

const step = (frame: number, item: TourItem, total: number): TotalStep => ({
  frame,
  t: Math.round((frame / TOUR_FPS) * 100) / 100,
  item,
  value: TOUR_ITEM_VALUES[item],
  total,
});

/**
 * Running-total steps, one table per cut, measured from the track JSONs
 * (first appearance of each tag; a tag that shows again later, such as the
 * lamp at 7.03 s in the landscape cut or the coffee table at 2.97 s in the
 * portrait cut, is not counted again).
 */
export const TOTALS: Record<TourCut, readonly TotalStep[]> = {
  landscape: [
    step(16, "Marble coffee table", 3800),
    step(45, "Cinema TV and media wall", 11700),
    step(74, "Green accent chair", 13450),
    step(103, "Italian leather sofa", 25850),
    step(132, "Walnut lounge chair", 28750),
    step(161, "Brass arc floor lamp", 30050),
    step(190, "Potted olive tree", 31000),
    step(243, "Dining table and 6 chairs", 40600),
    step(271, "Brass globe chandelier", 44800),
    step(299, "Framed art print", 47400),
    step(327, "Stone kitchen island", 65900),
  ],
  portrait: [
    step(15, "Marble coffee table", 3800),
    step(39, "Cinema TV and media wall", 11700),
    step(67, "Green accent chair", 13450),
    step(96, "Italian leather sofa", 25850),
    step(125, "Potted olive tree", 26800),
    step(195, "Brass arc floor lamp", 28100),
    step(265, "Dining table and 6 chairs", 37700),
    step(294, "Brass globe chandelier", 41900),
    step(300, "Framed art print", 44500),
    step(311, "Stone kitchen island", 63000),
  ],
};

/** Frame shown at video time v (a frame is shown from frame/fps until the next one). */
export function frameAt(v: number): number {
  return Math.max(0, Math.min(TOUR_FRAMES - 1, Math.floor(v * TOUR_FPS + 1e-6)));
}

/** The time to seek to for a frame: the middle of it, so that no rounding shows the one before. */
export function frameMiddle(frame: number): number {
  return (frame + 0.5) / TOUR_FPS;
}

/** Number of steps reached at video time v. Never counts a piece before its tag is on screen. */
export function stepsReachedAt(cut: TourCut, v: number): number {
  const f = frameAt(v);
  return TOTALS[cut].filter((s) => s.frame <= f).length;
}

export function runningTotalAt(cut: TourCut, v: number): number {
  const n = stepsReachedAt(cut, v);
  return n === 0 ? 0 : TOTALS[cut][n - 1].total;
}

export function tourSummary(cut: TourCut): { count: number; total: number } {
  const table = TOTALS[cut];
  return { count: table.length, total: table[table.length - 1].total };
}

/** The three dearest kinds of piece, one from each room of the stills or beside it; the rest in one line, so the bill adds up. */
export const BILL_ITEMS: readonly (readonly [label: string, item: TourItem])[] = [
  ["Leather sofa", "Italian leather sofa"],
  ["Dining table and chairs", "Dining table and 6 chairs"],
  ["Kitchen island", "Stone kitchen island"],
];

/** The film's total as a short bill. */
export function tourBill(cut: TourCut): { lines: readonly (readonly [label: string, value: number])[]; total: number } {
  const { count, total } = tourSummary(cut);
  const named = BILL_ITEMS.map(([label, item]) => [label, TOUR_ITEM_VALUES[item]] as const);
  const rest = total - named.reduce((sum, [, value]) => sum + value, 0);
  return { lines: [...named, [`${count - named.length} more pieces`, rest]], total };
}

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
export const formatUSD = (n: number): string => usd.format(n);

/** The sr-only sentence beside the total after the film, from the active table. */
export function tourTotalSentence(cut: TourCut): string {
  const { count, total } = tourSummary(cut);
  return `Demo: ${count} pieces of furniture priced in one pass, totaling ${formatUSD(total)} in demo prices.`;
}

/* ------------------------------------------------------------------ */
/* Stills (stills mode on the track, the slide show after the film)    */
/* ------------------------------------------------------------------ */

export interface TourStill {
  id: "living" | "dining" | "kitchen";
  src: string;
  width: number;
  height: number;
  /** Frame of the landscape capture the still was exported from. */
  frame: number;
  room: string;
  /** The tag visible on the still, at its FINAL value (the tags count up on screen). */
  tag: { item: TourItem; value: number };
  /** Describes the room only; the price is in the caption. */
  alt: string;
  /** object-position on a portrait stage (keeps the tag in view). */
  focus: string;
  /** Stills mode: this still shows from this room on. */
  fromRoom: TourRoomId;
}

export const STILLS: readonly TourStill[] = [
  {
    id: "living",
    src: "/media/tour/stills/tour-still-living-v1.jpg",
    width: 1600,
    height: 900,
    frame: 60,
    room: "Living room",
    tag: { item: "Cinema TV and media wall", value: TOUR_ITEM_VALUES["Cinema TV and media wall"] },
    alt: "Sunlit living room with a wood-framed media wall, a green accent chair, a dark marble coffee table and a tan leather sofa",
    focus: "46% 50%",
    fromRoom: "living",
  },
  {
    id: "dining",
    src: "/media/tour/stills/tour-still-dining-v1.jpg",
    width: 1600,
    height: 900,
    frame: 255,
    room: "Dining",
    tag: { item: "Dining table and 6 chairs", value: TOUR_ITEM_VALUES["Dining table and 6 chairs"] },
    alt: "Dining area beside tall curtained windows, with a window bench, an oval wooden table, dark upholstered chairs and a brass globe chandelier",
    focus: "64% 50%",
    fromRoom: "dining",
  },
  {
    id: "kitchen",
    src: "/media/tour/stills/tour-still-kitchen-v1.jpg",
    width: 1600,
    height: 900,
    frame: 350,
    room: "Kitchen",
    tag: { item: "Stone kitchen island", value: TOUR_ITEM_VALUES["Stone kitchen island"] },
    alt: "Kitchen with tall wood cabinets, a dark stone island and three bar stools under copper pendant lights",
    focus: "52% 50%",
    fromRoom: "kitchen",
  },
];

/** "Living room: Cinema TV and media wall, demo price $7,900" */
export function stillCaption(still: TourStill): string {
  return `${still.room}: ${still.tag.item}, demo price ${formatUSD(still.tag.value)}`;
}

/** Index into STILLS for video time v (living covers the living room and the window lounge). */
export function stillIndexAt(v: number): number {
  const roomId = ROOMS[roomIndexAt(v)].id;
  const exact = STILLS.findIndex((s) => s.fromRoom === roomId);
  if (exact >= 0) return exact;
  // A room without its own still keeps the previous one.
  let index = 0;
  const roomOrder = ROOMS.map((r) => r.id);
  STILLS.forEach((s, i) => {
    if (roomOrder.indexOf(s.fromRoom) <= roomOrder.indexOf(roomId)) index = i;
  });
  return index;
}

/* ------------------------------------------------------------------ */
/* Copy                                                                 */
/* ------------------------------------------------------------------ */

/**
 * Captions of the film. Each one holds the same place on the sheet at the
 * bottom of the stage while the progress p is in [from, to). The ranges never
 * overlap, so at most one caption is on screen, and the bottom edge is the
 * one area the price tags burned into the film never use (portrait tags sit
 * at 27% of the height, landscape tags stay above 75%).
 */
export const BEATS: readonly { id: string; text: string; from: number; to: number }[] = [
  { id: "beat-1", text: "This is a demo home in 3D. We go through it one piece at a time.", from: 0, to: 0.36 },
  { id: "beat-2", text: "Each piece gets a price, and the total goes up.", from: 0.38, to: 0.57 },
  { id: "beat-3", text: "Living room, dining room, kitchen: the total keeps going up.", from: 0.59, to: 0.76 },
  { id: "beat-4", text: "At the end, one clear total. Your dashboard adds up your monthly costs the same way.", from: 0.78, to: 0.92 },
];

export const TOUR_COPY = {
  /** The film is opened by the visitor: the button on the closed chapter, and what to expect. */
  start: "Start the 3D walk-through",
  startNote: "Takes about a minute. Scroll to move.",
  /** The same button where there is no film (reduced motion, Save-Data): it opens the slide show. */
  startNoteStills: "Three pictures, one for each room.",
  close: "Close the 3D walk-through",
  /** Name of the open film for screen readers. */
  film: "3D walk-through",
  skip: "Skip the 3D film",
  /** Label on the film's sheet, throughout the track, and beside the stills. */
  cornerLabel: "Demo prices, concept home",
  /** Quiet cue under the window before the scroll starts. */
  scrollCue: "Scroll to walk through",
  /** Caption of the running total. Never "value" or "estimate". */
  totalCaption: "Demo furniture total",
  /** Under the total, on the film's last frame. */
  piecesLine: (count: number) => `${count} pieces, one total`,
  stageEndNote: "Demo prices on a concept home",
  /** Heading of the slide show that stands in for the film. */
  stills: "Three rooms, one price at a time",
  /** Heading over the two totals after the film. */
  same: ["Same idea.", "Your home, your numbers."],
  explain:
    "The 3D home adds up its furniture. Your dashboard adds up what your home costs you. Change a number, and the total changes with it.",
  /** Under the two totals (owner decision). */
  disclaimer: "The 3D home is a computer-generated concept home with demo prices. It isn't your home, and it doesn't change your answer.",
  cta: "Walk through it yourself",
  // "large download" until the transfer size of /tours?home=penthouse is measured (build-spec §2.4 review fix).
  ctaNote: "The 3D home is a large download, so Wi-Fi is best.",
  dashboard: "See these costs in the dashboard",
} as const;

/**
 * CC BY 4.0 attribution (build-spec §2.4): creator, title, link, licence
 * link and "indicate changes". Shown in every mode. This is the only place
 * the chapter may use the scene's own title.
 */
export const TOUR_CREDIT = {
  before: "Fly-through rendered by Evalative from ",
  title: `"${TOUR_SCENE.title}"`,
  by: ` by ${TOUR_SCENE.creator} (`,
  // link: TOUR_SCENE.urlLabel -> TOUR_SCENE.url
  middle: "), a computer-generated 3D scene licensed ",
  // link: TOUR_SCENE.licence -> TOUR_SCENE.licenceUrl
  after: ". Camera path, price tags and edits by Evalative. Prices are demo values.",
} as const;

/** The credit as plain text (tests, alt contexts). */
export const TOUR_CREDIT_TEXT =
  TOUR_CREDIT.before +
  TOUR_CREDIT.title +
  TOUR_CREDIT.by +
  TOUR_SCENE.urlLabel +
  TOUR_CREDIT.middle +
  TOUR_SCENE.licence +
  TOUR_CREDIT.after;
