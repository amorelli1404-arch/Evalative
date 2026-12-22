/**
 * lib/kitchenRenovation/estimate.ts
 *
 * The deterministic kitchen cost engine: quantity x unit price, per line.
 * No AI and no hidden totals. Quantities are either measured by the user or
 * derived from another measurement by a stated rule (and marked
 * "estimated"); unit prices come only from pricing.ts or from the user's
 * own override. Lines whose quantity is unknown cost nothing and are
 * reported as missing rather than guessed.
 */

import {
  CATEGORY_LABELS, PRICE_SOURCES, PRICE_TABLE, tierBand,
  type CostCategory, type PriceEntry, type PriceId, type PriceUnit, type QualityTier, type QuantityKey, type Verification,
} from "./pricing";

export type CabinetChoice = "retain" | "repaint" | "reface" | "stock" | "semi_custom" | "custom";
export type WorktopChoice = "retain" | "laminate" | "wood" | "quartz" | "granite" | "marble" | "porcelain";
export type FlooringChoice = "retain" | "ceramic" | "porcelain" | "stone" | "engineered_wood" | "vinyl";

export const EXTRA_KEYS = [
  "backsplash", "sinkAndTap", "appliances", "lighting", "plumbingRelocation",
  "electricalUpgrade", "wallPainting", "ceilingWork", "island",
] as const;
export type ExtraKey = (typeof EXTRA_KEYS)[number];

export interface KitchenConfig {
  quality: QualityTier;
  cabinets: CabinetChoice;
  worktop: WorktopChoice;
  flooring: FlooringChoice;
  extras: Record<ExtraKey, boolean>;
  layoutChange: boolean;
}

/** What the user has measured. A missing or non-positive value means "not supplied". */
export interface KitchenMeasurements {
  floorAreaSqFt?: number;
  cabinetRunFt?: number;
  countertopAreaSqFt?: number;
  backsplashAreaSqFt?: number;
  ceilingHeightFt?: number;
  lightFixtures?: number;
}

export interface EstimateAdjustments {
  /** Applied to the labor part of every line. 0 = national prices as published. */
  localLaborPercent: number;
  /** Applied to materials only. US sales tax varies by state and locality. */
  salesTaxPercent: number;
  contingencyPercent: number;
}

/** The user's own figure for one line, replacing the derived quantity and/or the published price. */
export interface LineOverride {
  quantity?: number;
  unitPrice?: number;
}

export type QuantitySource = "measured" | "estimated" | "fixed" | "override" | "missing";

export interface ResolvedQuantity {
  value: number | null;
  source: QuantitySource;
  /** How an estimated quantity was derived, in plain words. */
  basis?: string;
}

export interface EstimateLine {
  id: PriceId;
  category: CostCategory;
  label: string;
  unit: PriceUnit;
  quantity: number | null;
  quantitySource: QuantitySource;
  quantityBasis?: string;
  unitLow: number;
  unitExpected: number;
  unitHigh: number;
  priceSource: "published" | "override";
  sourceName: string;
  sourceUrl?: string;
  sourceDate: string;
  verification: Verification | "user";
  laborShareBasis: PriceEntry["laborShareBasis"];
  note?: string;
  material: number;
  labor: number;
  low: number;
  expected: number;
  high: number;
}

export interface CategorySubtotal {
  category: CostCategory;
  label: string;
  material: number;
  labor: number;
  expected: number;
  lines: EstimateLine[];
}

export interface ScenarioTotal {
  subtotal: number;
  salesTax: number;
  contingency: number;
  total: number;
}

export type ConfidenceLevel = "moderate" | "low" | "very_low";

export interface EstimateConfidence {
  score: number;
  level: ConfidenceLevel;
  reasons: string[];
}

export interface KitchenEstimate {
  lines: EstimateLine[];
  categories: CategorySubtotal[];
  materials: number;
  labor: number;
  demolition: number;
  low: ScenarioTotal;
  expected: ScenarioTotal;
  high: ScenarioTotal;
  /** Selected work that could not be priced because a measurement is missing. */
  missing: string[];
  notes: string[];
  confidence: EstimateConfidence;
}

export const STANDARD_COUNTER_DEPTH_FT = 25.5 / 12;
export const STANDARD_BACKSPLASH_HEIGHT_FT = 1.5;
export const DEFAULT_CEILING_HEIGHT_FT = 8;

/** All prices are national and provisional, so confidence never reads higher than this. */
export const MAX_CONFIDENCE_SCORE = 70;
const MISSING_MEASUREMENT_PENALTY = 15;
const ESTIMATED_QUANTITY_PENALTY = 5;
const UNCONFIRMED_SOURCE_PENALTY = 20;
const NO_LOCAL_ADJUSTMENT_PENALTY = 10;
const MODERATE_THRESHOLD = 55;
const LOW_THRESHOLD = 35;

const CABINET_PRICE: Record<Exclude<CabinetChoice, "retain">, PriceId> = {
  repaint: "cabinetsRepaint", reface: "cabinetsReface", stock: "cabinetsStock", semi_custom: "cabinetsSemiCustom", custom: "cabinetsCustom",
};
const WORKTOP_PRICE: Record<Exclude<WorktopChoice, "retain">, PriceId> = {
  laminate: "worktopLaminate", wood: "worktopWood", quartz: "worktopQuartz", granite: "worktopGranite", marble: "worktopMarble", porcelain: "worktopPorcelain",
};
const FLOORING_PRICE: Record<Exclude<FlooringChoice, "retain">, PriceId> = {
  ceramic: "floorCeramic", porcelain: "floorPorcelain", stone: "floorStone", engineered_wood: "floorEngineeredWood", vinyl: "floorVinyl",
};
const EXTRA_PRICE: Record<ExtraKey, PriceId> = {
  backsplash: "backsplash", sinkAndTap: "sinkAndTap", appliances: "appliances", lighting: "lighting", plumbingRelocation: "plumbingRelocation",
  electricalUpgrade: "electricalUpgrade", wallPainting: "wallPainting", ceilingWork: "ceilingWork", island: "island",
};
const NEW_CABINET_CHOICES: readonly CabinetChoice[] = ["stock", "semi_custom", "custom"];

const MISSING_LABEL: Record<QuantityKey, string> = {
  floorArea: "the kitchen floor area",
  cabinetRun: "the length of the cabinet run",
  countertopArea: "the countertop area",
  backsplashArea: "the backsplash area",
  wallArea: "the kitchen floor area (for the wall area)",
  ceilingArea: "the kitchen floor area (for the ceiling)",
  lightFixtures: "the number of light fixtures",
};

function positive(value: number | undefined): number | null {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Resolves each quantity to a measured value, a stated derivation, or "missing". */
export function resolveQuantities(m: KitchenMeasurements): Record<QuantityKey, ResolvedQuantity> {
  const floor = positive(m.floorAreaSqFt);
  const run = positive(m.cabinetRunFt);
  const counter = positive(m.countertopAreaSqFt);
  const splash = positive(m.backsplashAreaSqFt);
  const height = positive(m.ceilingHeightFt);
  const fixtures = positive(m.lightFixtures);
  const missing: ResolvedQuantity = { value: null, source: "missing" };
  const wallHeight = height ?? DEFAULT_CEILING_HEIGHT_FT;

  return {
    floorArea: floor !== null ? { value: floor, source: "measured" } : missing,
    cabinetRun: run !== null ? { value: run, source: "measured" } : missing,
    countertopArea: counter !== null
      ? { value: counter, source: "measured" }
      : run !== null
        ? { value: round2(run * STANDARD_COUNTER_DEPTH_FT), source: "estimated", basis: "cabinet run x the standard 25.5 in countertop depth" }
        : missing,
    backsplashArea: splash !== null
      ? { value: splash, source: "measured" }
      : run !== null
        ? { value: round2(run * STANDARD_BACKSPLASH_HEIGHT_FT), source: "estimated", basis: "cabinet run x the standard 18 in gap between countertop and wall cabinets" }
        : missing,
    wallArea: floor !== null
      ? {
          value: round2(4 * Math.sqrt(floor) * wallHeight),
          source: "estimated",
          basis: `a square room of this floor area with ${height !== null ? "your" : "an assumed 8 ft"} ceiling height, no deduction for cabinets, doors or windows`,
        }
      : missing,
    ceilingArea: floor !== null ? { value: floor, source: "measured" } : missing,
    lightFixtures: fixtures !== null ? { value: Math.round(fixtures), source: "measured" } : missing,
  };
}

/** The price lines a configuration selects, in category order. */
export function selectedPriceIds(config: KitchenConfig): PriceId[] {
  const ids: PriceId[] = [];
  const replacesFixtures = NEW_CABINET_CHOICES.includes(config.cabinets) || config.worktop !== "retain" || config.flooring !== "retain";
  if (replacesFixtures) ids.push("demolition");
  if (config.cabinets !== "retain") ids.push(CABINET_PRICE[config.cabinets]);
  if (config.worktop !== "retain") ids.push(WORKTOP_PRICE[config.worktop]);
  if (config.flooring !== "retain") ids.push(FLOORING_PRICE[config.flooring]);
  for (const key of EXTRA_KEYS) if (config.extras[key]) ids.push(EXTRA_PRICE[key]);
  if (config.extras.plumbingRelocation || config.extras.electricalUpgrade || config.layoutChange) ids.push("permit");
  return ids;
}

function buildLine(
  id: PriceId, tier: QualityTier, quantities: Record<QuantityKey, ResolvedQuantity>, adjustments: EstimateAdjustments, override: LineOverride | undefined,
): EstimateLine {
  const entry: PriceEntry = PRICE_TABLE[id];
  const source = PRICE_SOURCES[entry.source];

  const overrideQuantity = positive(override?.quantity);
  const resolved: ResolvedQuantity = overrideQuantity !== null
    ? { value: overrideQuantity, source: "override" }
    : entry.quantityKey
      ? quantities[entry.quantityKey]
      : { value: 1, source: "fixed" };

  // Zero is a real price: something already owned or given free.
  const ownPrice = override?.unitPrice;
  const overridePrice = ownPrice !== undefined && Number.isFinite(ownPrice) && ownPrice >= 0 ? ownPrice : null;
  const band = overridePrice !== null ? { low: overridePrice, expected: overridePrice, high: overridePrice } : tierBand(entry, tier);

  // A price the user was quoted is already local.
  const laborFactor = overridePrice !== null ? 1 : 1 + adjustments.localLaborPercent / 100;
  const priced = (unitPrice: number) => {
    const base = (resolved.value ?? 0) * unitPrice;
    const material = base * (1 - entry.laborShare);
    const labor = base * entry.laborShare * laborFactor;
    return { material: Math.round(material), labor: Math.round(labor) };
  };
  const low = priced(band.low);
  const expected = priced(band.expected);
  const high = priced(band.high);

  return {
    id,
    category: entry.category,
    label: entry.label,
    unit: entry.unit,
    quantity: resolved.value,
    quantitySource: resolved.source,
    quantityBasis: resolved.basis,
    unitLow: band.low,
    unitExpected: band.expected,
    unitHigh: band.high,
    priceSource: overridePrice !== null ? "override" : "published",
    sourceName: overridePrice !== null ? "Your own price" : source.name,
    sourceUrl: overridePrice !== null ? undefined : "url" in source ? source.url : undefined,
    sourceDate: overridePrice !== null ? "" : source.sourceDate,
    verification: overridePrice !== null ? "user" : source.verification,
    laborShareBasis: entry.laborShareBasis,
    note: entry.note,
    material: expected.material,
    labor: expected.labor,
    low: low.material + low.labor,
    expected: expected.material + expected.labor,
    high: high.material + high.labor,
  };
}

function scenarioTotal(subtotal: number, materials: number, adjustments: EstimateAdjustments): ScenarioTotal {
  const salesTax = Math.round(materials * (adjustments.salesTaxPercent / 100));
  const contingency = Math.round((subtotal + salesTax) * (adjustments.contingencyPercent / 100));
  return { subtotal, salesTax, contingency, total: subtotal + salesTax + contingency };
}

function assessConfidence(lines: EstimateLine[], missingCount: number, adjustments: EstimateAdjustments): EstimateConfidence {
  const reasons: string[] = ["Every price is a national published range, not a local quote."];
  let score = 100;

  if (missingCount > 0) {
    score -= MISSING_MEASUREMENT_PENALTY * missingCount;
    reasons.push(`${missingCount} selected item${missingCount === 1 ? " is" : "s are"} not priced because a measurement is missing.`);
  }
  const estimated = lines.filter((line) => line.quantitySource === "estimated").length;
  if (estimated > 0) {
    score -= ESTIMATED_QUANTITY_PENALTY * estimated;
    reasons.push(`${estimated} quantit${estimated === 1 ? "y is" : "ies are"} derived from another measurement, not measured directly.`);
  }
  const total = lines.reduce((sum, line) => sum + line.expected, 0);
  const unconfirmed = lines.filter((line) => line.verification === "search").reduce((sum, line) => sum + line.expected, 0);
  if (total > 0 && unconfirmed > 0) {
    const share = unconfirmed / total;
    score -= Math.round(UNCONFIRMED_SOURCE_PENALTY * share);
    reasons.push(`${Math.round(share * 100)}% of the cost uses prices reported by search summaries whose source page could not be opened to confirm.`);
  }
  if (adjustments.localLaborPercent === 0) {
    score -= NO_LOCAL_ADJUSTMENT_PENALTY;
    reasons.push("No state or local labor adjustment is set, so labor is priced at the national level.");
  }

  const capped = Math.max(0, Math.min(MAX_CONFIDENCE_SCORE, score));
  const level: ConfidenceLevel = capped >= MODERATE_THRESHOLD ? "moderate" : capped >= LOW_THRESHOLD ? "low" : "very_low";
  return { score: capped, level, reasons };
}

export function calculateKitchenEstimate(
  config: KitchenConfig,
  measurements: KitchenMeasurements,
  adjustments: EstimateAdjustments,
  overrides: Partial<Record<PriceId, LineOverride>> = {},
): KitchenEstimate {
  const quantities = resolveQuantities(measurements);
  const lines = selectedPriceIds(config).map((id) => buildLine(id, config.quality, quantities, adjustments, overrides[id]));

  const missing = lines
    .filter((line) => line.quantity === null)
    .map((line) => {
      const key = (PRICE_TABLE[line.id] as PriceEntry).quantityKey;
      return `${line.label}: needs ${key ? MISSING_LABEL[key] : "a quantity"}.`;
    });

  const notes: string[] = [];
  if (config.layoutChange && !config.extras.plumbingRelocation && !config.extras.electricalUpgrade) {
    notes.push("You are changing the layout, but moving plumbing and electrical work are not selected, so neither is in this estimate.");
  }
  if (lines.some((line) => line.id === "appliances")) notes.push("Appliance delivery and hook-up are not included.");

  const categoryOrder = Object.keys(CATEGORY_LABELS) as CostCategory[];
  const categories: CategorySubtotal[] = categoryOrder
    .map((category) => {
      const own = lines.filter((line) => line.category === category);
      return {
        category,
        label: CATEGORY_LABELS[category],
        material: own.reduce((sum, line) => sum + line.material, 0),
        labor: own.reduce((sum, line) => sum + line.labor, 0),
        expected: own.reduce((sum, line) => sum + line.expected, 0),
        lines: own,
      };
    })
    .filter((subtotal) => subtotal.lines.length > 0);

  const sum = (pick: (line: EstimateLine) => number) => lines.reduce((total, line) => total + pick(line), 0);
  const materials = sum((line) => line.material);
  const labor = sum((line) => line.labor);
  const expectedSubtotal = sum((line) => line.expected);
  // Materials for the low/high scenarios scale with each scenario's subtotal.
  const materialShare = expectedSubtotal > 0 ? materials / expectedSubtotal : 0;
  const lowSubtotal = sum((line) => line.low);
  const highSubtotal = sum((line) => line.high);

  return {
    lines,
    categories,
    materials,
    labor,
    demolition: categories.find((c) => c.category === "demolition")?.expected ?? 0,
    low: scenarioTotal(lowSubtotal, lowSubtotal * materialShare, adjustments),
    expected: scenarioTotal(expectedSubtotal, materials, adjustments),
    high: scenarioTotal(highSubtotal, highSubtotal * materialShare, adjustments),
    missing,
    notes,
    confidence: assessConfidence(lines.filter((line) => line.quantity !== null), missing.length, adjustments),
  };
}
