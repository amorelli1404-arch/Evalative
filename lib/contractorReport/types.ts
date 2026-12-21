/**
 * lib/contractorReport/types.ts
 *
 * The shape of a Contractor-Ready Renovation Report: a renovation
 * specification a homeowner sends to contractors to get comparable quotes.
 * Kitchens only, built on lib/kitchenRenovation. Everything in a
 * ContractorReport is ready to print: no figure needs further arithmetic
 * and every sentence is final.
 *
 * Two rules run through every type here:
 *   - Where a figure came from is always stated (FigureSource).
 *   - Nothing is invented. A missing fact prints as TO_BE_CONFIRMED and a
 *     missing figure is null with source "contractor".
 */

import type { AssessedPart, Condition } from "../kitchenRenovation/presets";

/** Printed wherever the homeowner has not supplied a fact. */
export const TO_BE_CONFIRMED = "To be confirmed on site";

/**
 * Where a figure came from.
 *   user        measured or entered by the homeowner
 *   calculated  worked out from the homeowner's own measurements by a stated rule
 *   estimated   from published pricing data or a standard dimension, not from this kitchen
 *   contractor  not known; the contractor is asked to confirm it
 */
export type FigureSource = "user" | "calculated" | "estimated" | "contractor";

export const FIGURE_SOURCE_LABELS: Record<FigureSource, string> = {
  user: "Supplied by homeowner",
  calculated: "Calculated from homeowner's measurements",
  estimated: "Estimate",
  contractor: "Contractor to confirm",
};

/** What the homeowner tells the contractor about the job. Every field is optional. */
export interface ContractorIntake {
  projectTitle?: string;
  address?: string;
  propertyType?: string;
  /** Defaults to "Kitchen". */
  area?: string;
  objectives?: string;
  finishQuality?: string;
  preferredMaterials?: string;
  /** The homeowner's budget in dollars, or null / absent when they prefer not to state one. */
  budget?: number | null;
  /** Access, working hours, occupied home, HOA rules, pets, parking. */
  constraints?: string;
  /** Anything the contractor must include or keep. */
  requirements?: string;
  preparedFor?: string;
  preparedBy?: string;
  contact?: { email?: string; phone?: string; website?: string };
}

export type PackageId =
  | "protection"
  | "removal"
  | "layout"
  | "plumbing"
  | "electrical"
  | "surface_prep"
  | "flooring"
  | "cabinets"
  | "island"
  | "countertops"
  | "backsplash"
  | "sink_faucet"
  | "appliances"
  | "lighting"
  | "painting"
  | "handover";

/** The homeowner's changes to the packages on the review screen. A package absent from both lists is included as specified. */
export interface PackageEdits {
  /** Left out of the job: not in the totals, listed under exclusions. */
  excluded?: PackageId[];
  /** Priced separately as an option: shown, but not in the base totals. */
  optional?: PackageId[];
}

export interface ReportReference {
  /** Stable for a property and day, e.g. "EV-K-261221-7F3A". */
  ref: string;
  /** 1 for the first saved version of this report, then 2, 3... */
  version: number;
  /** "Dec 21, 2026". */
  date: string;
}

export interface ReportField {
  label: string;
  /** The homeowner's text, or TO_BE_CONFIRMED. */
  value: string;
  isConfirmed: boolean;
}

export interface ConditionRow {
  part: AssessedPart;
  label: string;
  condition: Condition;
  conditionLabel: string;
  /** Always "Homeowner-reported": nothing in this report was inspected. */
  source: string;
}

export interface ReportQuantity {
  label: string;
  /** Null when not known. */
  value: number | null;
  unit: string;
  source: FigureSource;
  /** How it was arrived at, in plain words. */
  method: string;
}

export interface CostRange {
  low: number;
  expected: number;
  high: number;
}

export interface WorkPackage {
  id: PackageId;
  /** 1-based position among the packages listed, in build order. */
  number: number;
  title: string;
  description: string;
  /** What the contractor is asked to do, one task per line. */
  work: string[];
  /** Materials this package needs, as specified by the homeowner's choices. */
  materials: string[];
  quantities: ReportQuantity[];
  /** The finish level chosen, e.g. "Mid-range". Null where it does not apply. */
  quality: string | null;
  /** Packages that must be finished first. Only ids present in the report. */
  dependsOn: PackageId[];
  /** Points the contractor is asked to check and confirm. */
  toConfirm: string[];
  /** Preliminary cost from published national prices. Null when nothing in this package is priced. */
  cost: CostRange | null;
  optional: boolean;
  excluded: boolean;
}

export interface MaterialRow {
  category: string;
  specification: string;
  quality: string;
  finish: string | null;
  dimensions: string | null;
  quantity: number | null;
  unit: string;
  source: FigureSource;
  alternatives: string[];
  /** True until the homeowner or contractor fixes the exact product. */
  provisional: boolean;
}

export interface CostCategoryRow {
  category: string;
  materials: number;
  labor: number;
  low: number;
  expected: number;
  high: number;
}

export interface ReportCost {
  /** Included, non-optional packages only. */
  byCategory: CostCategoryRow[];
  materials: number;
  labor: number;
  subtotal: CostRange;
  salesTax: CostRange;
  /** How sales tax was worked out, or that none is included. */
  salesTaxAssumption: string;
  contingency: CostRange;
  contingencyPercent: number;
  total: CostRange;
  /** Optional packages, each with its own preliminary cost, outside the totals. */
  options: { id: PackageId; title: string; cost: CostRange | null }[];
  /** What the figures leave out. */
  exclusions: string[];
  /** Selected work that could not be priced, and why. */
  unpriced: string[];
  /** The homeowner's budget against the expected total, or null when no budget was given. */
  budgetNote: string | null;
  /** "Preliminary estimate, not a contractor quotation..." */
  basis: string;
}

export interface ReportPhase {
  key: string;
  label: string;
  /** "2-5 working days". */
  duration: string;
  detail: string;
  dependsOn: string | null;
  /** Ordering, fabrication or curing time rather than days of work on site. */
  isWaiting: boolean;
  /** True when on-site work on other phases can continue during this one. */
  canOverlap: boolean;
}

export interface ReportTimeline {
  phases: ReportPhase[];
  /** "3 to 7 weeks". */
  total: string;
  /** Says the durations are planning assumptions, not a contractor's schedule. */
  note: string;
}

export interface QuotationRequest {
  intro: string;
  requirements: string[];
  /** One row per included or optional package, for the contractor to fill in. */
  responseRows: { number: number; title: string; isOption: boolean }[];
}

export interface ContractorReport {
  kind: "kitchen";
  reference: ReportReference;
  title: string;
  /** Project facts for the cover and the first section. */
  project: ReportField[];
  /** Prepared for / prepared by / contact, only the ones supplied. */
  parties: ReportField[];
  summary: string[];
  /** isReported is false when the homeowner rated nothing: print the note alone, without six "Not assessed" rows. */
  condition: { rows: ConditionRow[]; isReported: boolean; note: string };
  /** Included and optional packages in build order, then nothing: excluded ones are in excludedPackages. */
  packages: WorkPackage[];
  excludedPackages: WorkPackage[];
  materialsSchedule: MaterialRow[];
  quantitySchedule: ReportQuantity[];
  cost: ReportCost;
  timeline: ReportTimeline;
  quotationRequest: QuotationRequest;
  /** Matters that need a licensed professional's inspection. Never approvals. */
  technical: string[];
  checklist: { before: string[]; during: string[]; after: string[] };
  disclaimer: string;
  /** False when no work is selected: the report then has no packages and says so in the summary. */
  hasWork: boolean;
}

/** A saved version of a report, kept in this browser. */
export interface SavedReportVersion {
  version: number;
  /** ISO time it was saved. */
  savedAt: string;
  report: ContractorReport;
}
