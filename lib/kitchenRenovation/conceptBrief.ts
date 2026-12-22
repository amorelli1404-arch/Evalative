/**
 * lib/kitchenRenovation/conceptBrief.ts
 *
 * The user's kitchen choices as a plain-text brief for a designer or an
 * image tool of their own. Evalative makes no image. The brief is about how
 * the room looks: it takes no price, value or address, and dollar amounts in
 * the user's own words are taken out. Their words can still hold personal
 * details, so the screen shows the whole brief before it can be copied.
 */

import { EXTRA_KEYS, type ExtraKey, type KitchenConfig } from "./estimate";

export const LOOK_KEYS = ["modern", "transitional", "traditional", "farmhouse", "industrial"] as const;
export type LookKey = (typeof LOOK_KEYS)[number];
export const COLOR_KEYS = ["white", "wood", "dark", "green", "blue"] as const;
export type ColorKey = (typeof COLOR_KEYS)[number];

export const LOOKS: Record<LookKey, { label: string; words: string }> = {
  modern: { label: "Modern", words: "modern, with flat fronts, clean lines and little ornament" },
  transitional: { label: "Transitional", words: "transitional, with simple framed fronts between modern and traditional" },
  traditional: { label: "Traditional", words: "traditional, with paneled fronts and classic hardware" },
  farmhouse: { label: "Farmhouse", words: "farmhouse, with framed fronts, warm textures and open shelves" },
  industrial: { label: "Industrial", words: "industrial, with metal, plain surfaces and visible hardware" },
};
export const COLORS_FOR_BRIEF: Record<ColorKey, { label: string; words: string }> = {
  white: { label: "White and light", words: "white and pale neutrals" },
  wood: { label: "Warm wood", words: "natural wood tones with warm neutrals" },
  dark: { label: "Dark", words: "charcoal and deep neutrals" },
  green: { label: "Green", words: "muted green with soft white" },
  blue: { label: "Blue", words: "deep blue with soft white" },
};

const CABINETS: Record<KitchenConfig["cabinets"], string> = {
  retain: "the existing cabinets, unchanged",
  repaint: "the existing cabinets, repainted",
  reface: "the existing cabinet boxes with new doors and fronts",
  stock: "new stock cabinets",
  semi_custom: "new semi-custom cabinets",
  custom: "new custom cabinets",
};
const COUNTERTOPS: Record<KitchenConfig["worktop"], string> = {
  retain: "the existing countertops, unchanged",
  laminate: "laminate countertops",
  wood: "wood countertops",
  quartz: "quartz countertops",
  granite: "granite countertops",
  marble: "marble countertops",
  porcelain: "porcelain slab countertops",
};
const FLOORING: Record<KitchenConfig["flooring"], string> = {
  retain: "the existing floor, unchanged",
  ceramic: "ceramic tile floor",
  porcelain: "porcelain tile floor",
  stone: "natural stone floor",
  engineered_wood: "engineered wood floor",
  vinyl: "vinyl plank floor",
};
/** Work that shows in a picture. Pipes and wiring do not. */
const VISIBLE_EXTRAS: Partial<Record<ExtraKey, string>> = {
  backsplash: "new tile backsplash",
  sinkAndTap: "new sink and faucet",
  appliances: "new appliances",
  lighting: "new light fixtures",
  wallPainting: "freshly painted walls",
  ceilingWork: "repaired and repainted ceiling",
  island: "a kitchen island",
};

const DOLLAR_AMOUNT = /\$\s*\d[\d,.]*\s*(?:k|m|thousand|million)?\b/gi;

/** The user's words on one line, without dollar amounts. */
function ownWords(text: string): string {
  return text.replace(DOLLAR_AMOUNT, " (amount left out) ").replace(/\$/g, "").replace(/\s+/g, " ").replace(/ ([.,;:!?])/g, "$1").trim();
}

export interface ConceptBriefInput {
  config: KitchenConfig;
  /** A LookKey, or empty when none is chosen. */
  look: string;
  /** A ColorKey, or empty when none is chosen. */
  colors: string;
  description: string;
}

export function buildConceptBrief({ config, look, colors, description }: ConceptBriefInput): string {
  const lookWords = LOOK_KEYS.find((key) => key === look);
  const colorWords = COLOR_KEYS.find((key) => key === colors);
  const words = ownWords(description);
  const extras = EXTRA_KEYS.flatMap((key) => (config.extras[key] && VISIBLE_EXTRAS[key] ? [VISIBLE_EXTRAS[key]] : []));

  return [
    "Kitchen concept, based on the photo of the room supplied with this brief.",
    "",
    "Keep the walls, windows, doors and ceiling height exactly as they are in the photo, and keep the same camera position.",
    config.layoutChange ? "The cabinets and appliances may move, but only inside the same walls." : "Keep the sink, range and appliances where they are.",
    "",
    "Show:",
    `- ${CABINETS[config.cabinets]}`,
    `- ${COUNTERTOPS[config.worktop]}`,
    `- ${FLOORING[config.flooring]}`,
    ...extras.map((extra) => `- ${extra}`),
    "",
    ...(lookWords ? [`Style: ${LOOKS[lookWords].words}.`] : []),
    ...(colorWords ? [`Colors: ${COLORS_FOR_BRIEF[colorWords].words}.`] : []),
    ...(words ? [`In my words: ${words}`] : []),
    "Do not add rooms, windows or views that are not in the photo.",
    "This is a concept, not a prediction of the finished room. Label the image as a concept.",
  ].join("\n");
}
