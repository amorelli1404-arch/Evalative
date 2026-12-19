/**
 * lib/comparableRelevance.ts
 *
 * "Why is this listing a comparable?" in a sentence, built only from fields
 * the listing actually carries: distance, size against the subject, bedroom
 * and bathroom counts, how long ago it was listed and RentCast's own
 * similarity figure.
 *
 * This DESCRIBES a listing; it does not score or weight it, and nothing here
 * feeds a valuation. The thresholds are presentation rules of thumb, exported
 * so the interface can restate them. A field that was not returned is named
 * as not reported -- it is never read as zero, and never guessed.
 */

import { parseCalendarDate } from "./sourceMeta";

/** Satisfied structurally by both ComparableSale and RentalComparable (lib/api/client.ts). */
export interface RelevanceComparable {
  distance_miles: number | null;
  square_footage: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  listed_date: string | null;
  correlation: number | null;
}

export interface RelevanceSubject {
  sqft: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
}

export const COMPARABLE_RELEVANCE_RULES = {
  /** At or under this distance counts in the listing's favour. */
  nearMiles: 0.5,
  /** At or over this distance is a caution. */
  farMiles: 1.5,
  /** Size within this share of the subject counts as similar. */
  similarSizePercent: 10,
  /** Size this far from the subject, or further, is a caution. */
  differentSizePercent: 25,
  /** A bathroom count this far from the subject, or further, is a caution. */
  bathroomGapForCaution: 1,
  /** Listed within this many days counts as recent. */
  recentDays: 90,
  /** Listed this many days ago, or more, is a caution. */
  staleDays: 180,
  /** RentCast similarity at or above this counts in the listing's favour. */
  strongSimilarityPercent: 90,
  /** RentCast similarity below this is a caution. */
  weakSimilarityPercent: 70,
  /** Fewer described fields than this and no tier is given. */
  minFieldsForTier: 2,
  /** Fields in favour needed, with no cautions, for the closest tier. */
  minSupportsForCloseTier: 3,
  /** This many cautions, or more, puts a listing in the loosest tier. */
  cautionsForLooseTier: 2,
} as const;

export type RelevanceKey = "distance" | "size" | "bedrooms" | "bathrooms" | "recency" | "similarity";
export type RelevanceStanding = "supports" | "neutral" | "caution" | "missing";
export type RelevanceTier = "close" | "partial" | "loose" | "unknown";

export interface RelevanceLine {
  key: RelevanceKey;
  standing: RelevanceStanding;
  text: string;
}

export interface ComparableRelevance {
  tier: RelevanceTier;
  tierLabel: string;
  /** Every field in a fixed order, including the ones not reported. */
  lines: RelevanceLine[];
  reasons: RelevanceLine[];
  cautions: RelevanceLine[];
  /** Fields that could not be described because the listing or the subject lacks them. */
  missing: RelevanceKey[];
  /** One short factual sentence, ending with what was not reported. */
  summary: string;
}

export const RELEVANCE_TIER_LABEL: Record<RelevanceTier, string> = {
  close: "Close match",
  partial: "Partial match",
  loose: "Loose match",
  unknown: "Too little detail to say",
};

export const RELEVANCE_FIELD_LABEL: Record<RelevanceKey, string> = {
  distance: "distance",
  size: "size",
  bedrooms: "bedrooms",
  bathrooms: "bathrooms",
  recency: "listed date",
  similarity: "RentCast similarity",
};

export const NO_RELEVANCE_DETAIL = "No detail returned to judge this listing by.";

const MS_PER_DAY = 86_400_000;
const PERCENT = 100;

function isUsable(value: number | null | undefined): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export interface RelevanceOptions {
  /**
   * What to call the similarity figure. Defaults to "RentCast similarity";
   * demonstration listings must pass a label that does not name RentCast.
   */
  similarityLabel?: string;
}

function fieldLabel(key: RelevanceKey, options: RelevanceOptions): string {
  return key === "similarity" && options.similarityLabel ? options.similarityLabel : RELEVANCE_FIELD_LABEL[key];
}

function missing(key: RelevanceKey, options: RelevanceOptions = {}): RelevanceLine {
  return { key, standing: "missing", text: `${fieldLabel(key, options)} not reported` };
}

function plural(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}

function describeDistance(miles: number | null): RelevanceLine {
  if (!isUsable(miles) || miles < 0) return missing("distance");
  const rules = COMPARABLE_RELEVANCE_RULES;
  const standing: RelevanceStanding = miles <= rules.nearMiles ? "supports" : miles >= rules.farMiles ? "caution" : "neutral";
  return { key: "distance", standing, text: `${miles.toFixed(1)} mi away` };
}

/** Signed size difference against the subject, in percent; null when either side is unknown. */
export function sizeDifferencePercent(compSqft: number | null, subjectSqft: number | null): number | null {
  if (!isUsable(compSqft) || !isUsable(subjectSqft) || compSqft <= 0 || subjectSqft <= 0) return null;
  return ((compSqft - subjectSqft) / subjectSqft) * PERCENT;
}

function describeSize(compSqft: number | null, subjectSqft: number | null): RelevanceLine {
  const difference = sizeDifferencePercent(compSqft, subjectSqft);
  if (difference === null) return missing("size");
  const rules = COMPARABLE_RELEVANCE_RULES;
  const magnitude = Math.abs(difference);
  const rounded = Math.round(magnitude);
  const standing: RelevanceStanding =
    magnitude <= rules.similarSizePercent ? "supports" : magnitude >= rules.differentSizePercent ? "caution" : "neutral";
  const text = rounded === 0 ? "same size" : `${rounded}% ${difference > 0 ? "larger" : "smaller"}`;
  return { key: "size", standing, text };
}

function describeBedrooms(comp: number | null, subject: number | null): RelevanceLine {
  if (!isUsable(comp) || !isUsable(subject)) return missing("bedrooms");
  if (comp === subject) return { key: "bedrooms", standing: "supports", text: `same bedrooms (${comp})` };
  return { key: "bedrooms", standing: "caution", text: `${plural(comp, "bedroom")} against ${subject}` };
}

function describeBathrooms(comp: number | null, subject: number | null): RelevanceLine {
  if (!isUsable(comp) || !isUsable(subject)) return missing("bathrooms");
  if (comp === subject) return { key: "bathrooms", standing: "supports", text: `same bathrooms (${comp})` };
  const isFarApart = Math.abs(comp - subject) >= COMPARABLE_RELEVANCE_RULES.bathroomGapForCaution;
  return { key: "bathrooms", standing: isFarApart ? "caution" : "neutral", text: `${plural(comp, "bathroom")} against ${subject}` };
}

/** Whole days between the listed date and today; null when unknown, unreadable or in the future. */
export function daysSinceListed(listedDate: string | null, today: Date): number | null {
  const listed = parseCalendarDate(listedDate);
  if (!listed || Number.isNaN(today.getTime())) return null;
  const listedUtc = Date.UTC(listed.year, listed.month - 1, listed.day);
  const todayUtc = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const days = Math.round((todayUtc - listedUtc) / MS_PER_DAY);
  return days < 0 ? null : days;
}

function describeRecency(listedDate: string | null, today: Date): RelevanceLine {
  const days = daysSinceListed(listedDate, today);
  if (days === null) return missing("recency");
  const rules = COMPARABLE_RELEVANCE_RULES;
  const standing: RelevanceStanding = days <= rules.recentDays ? "supports" : days >= rules.staleDays ? "caution" : "neutral";
  return { key: "recency", standing, text: days === 0 ? "listed today" : `listed ${plural(days, "day")} ago` };
}

/** RentCast's correlation as a 0-100 percentage. It arrives as 0-1 or 0-100; null when absent or out of range. */
export function similarityPercent(correlation: number | null): number | null {
  if (!isUsable(correlation) || correlation < 0) return null;
  const percent = correlation <= 1 ? correlation * PERCENT : correlation;
  return percent > PERCENT ? null : percent;
}

function describeSimilarity(correlation: number | null, options: RelevanceOptions): RelevanceLine {
  const percent = similarityPercent(correlation);
  if (percent === null) return missing("similarity", options);
  const rules = COMPARABLE_RELEVANCE_RULES;
  const standing: RelevanceStanding =
    percent >= rules.strongSimilarityPercent ? "supports" : percent < rules.weakSimilarityPercent ? "caution" : "neutral";
  return { key: "similarity", standing, text: `${fieldLabel("similarity", options)} ${Math.round(percent)}%` };
}

function tierFor(supports: number, cautions: number, described: number): RelevanceTier {
  const rules = COMPARABLE_RELEVANCE_RULES;
  if (described < rules.minFieldsForTier) return "unknown";
  if (cautions >= rules.cautionsForLooseTier || cautions > supports) return "loose";
  if (cautions === 0 && supports >= rules.minSupportsForCloseTier) return "close";
  return "partial";
}

function summarise(lines: RelevanceLine[], options: RelevanceOptions): string {
  const described = lines.filter((line) => line.standing !== "missing");
  const absent = lines.filter((line) => line.standing === "missing");
  if (described.length === 0) return NO_RELEVANCE_DETAIL;
  const facts = described.map((line) => line.text).join(" · ");
  const sentence = `${facts.charAt(0).toUpperCase()}${facts.slice(1)}.`;
  if (absent.length === 0) return sentence;
  return `${sentence} Not reported: ${absent.map((line) => fieldLabel(line.key, options)).join(", ")}.`;
}

/**
 * Describes one comparable against the subject property.
 * @param today The reader's current date, passed in so the result is repeatable.
 */
export function explainComparable(
  comp: RelevanceComparable,
  subject: RelevanceSubject,
  today: Date,
  options: RelevanceOptions = {},
): ComparableRelevance {
  const lines: RelevanceLine[] = [
    describeDistance(comp.distance_miles),
    describeSize(comp.square_footage, subject.sqft),
    describeBedrooms(comp.bedrooms, subject.bedrooms),
    describeBathrooms(comp.bathrooms, subject.bathrooms),
    describeRecency(comp.listed_date, today),
    describeSimilarity(comp.correlation, options),
  ];
  const reasons = lines.filter((line) => line.standing === "supports");
  const cautions = lines.filter((line) => line.standing === "caution");
  const absent = lines.filter((line) => line.standing === "missing");
  const tier = tierFor(reasons.length, cautions.length, lines.length - absent.length);

  return {
    tier,
    tierLabel: RELEVANCE_TIER_LABEL[tier],
    lines,
    reasons,
    cautions,
    missing: absent.map((line) => line.key),
    summary: summarise(lines, options),
  };
}

/** The rules above in plain words, for a "How relevance is described" disclosure. */
export function describeRelevanceRules(options: RelevanceOptions = {}): string[] {
  const rules = COMPARABLE_RELEVANCE_RULES;
  return [
    `Distance: ${rules.nearMiles} mi or less counts in a listing's favour; ${rules.farMiles} mi or more is a caution.`,
    `Size: within ${rules.similarSizePercent}% of the subject counts as similar; ${rules.differentSizePercent}% or more apart is a caution.`,
    `Bedrooms: the same count counts in its favour; any difference is a caution.`,
    `Bathrooms: the same count counts in its favour; ${rules.bathroomGapForCaution} or more apart is a caution.`,
    `Listed date: within ${rules.recentDays} days counts as recent; ${rules.staleDays} days or more is a caution.`,
    `${fieldLabel("similarity", options)}: ${rules.strongSimilarityPercent}% or more counts in its favour; under ${rules.weakSimilarityPercent}% is a caution.`,
    `A field the listing or the subject does not report is named as not reported. It is never treated as zero.`,
    `These are descriptions, not a score. They do not change any valuation or weighting.`,
  ];
}
