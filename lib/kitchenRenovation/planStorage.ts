/**
 * lib/kitchenRenovation/planStorage.ts
 *
 * The kitchen plan, remembered in this browser per property. Photos are left
 * out: they exist only as links into the open tab. A damaged field falls back
 * to its starting value instead of losing the whole plan.
 */

import { z } from "zod";
import type { AssumptionStore } from "../assumptionStorage";
import { EXTRA_KEYS, type LineOverride } from "./estimate";
import { DEFAULT_ADJUSTMENTS, EMPTY_ASSESSMENT, SCOPE_PRESETS } from "./presets";
import { PRICE_TABLE, QUALITY_TIERS, type PriceId } from "./pricing";
import { isStateCode, type StateCode } from "./stateLabor";

const STORAGE_KEY = "evalative.dashboard.kitchenPlan.v1";

const amount = z.number().nonnegative().optional().catch(undefined);
const condition = z.enum(["good", "worn", "damaged", "unknown"]).catch("unknown");
const flag = z.boolean().catch(false);

const overridesSchema = z
  .record(z.string(), z.object({ quantity: amount, unitPrice: amount }))
  .transform((lines) => Object.fromEntries(Object.entries(lines).filter(([id]) => id in PRICE_TABLE)) as Partial<Record<PriceId, LineOverride>>);

const savedSchema = z.object({
  id: z.string(),
  name: z.string(),
  low: z.number(),
  expected: z.number(),
  high: z.number(),
  weeks: z.string(),
  valueAdded: z.number().nullable(),
  roiPercent: z.number().nullable(),
});

const planSchema = z.object({
  description: z.string().catch(""),
  assessment: z
    .object({ cabinets: condition, worktops: condition, flooring: condition, walls: condition, plumbing: condition, electrical: condition })
    .catch(EMPTY_ASSESSMENT),
  measurements: z
    .object({ floorAreaSqFt: amount, cabinetRunFt: amount, countertopAreaSqFt: amount, backsplashAreaSqFt: amount, ceilingHeightFt: amount, lightFixtures: amount })
    .catch({}),
  config: z
    .object({
      quality: z.enum(QUALITY_TIERS),
      cabinets: z.enum(["retain", "repaint", "reface", "stock", "semi_custom", "custom"]),
      worktop: z.enum(["retain", "laminate", "wood", "quartz", "granite", "marble", "porcelain"]),
      flooring: z.enum(["retain", "ceramic", "porcelain", "stone", "engineered_wood", "vinyl"]),
      layoutChange: flag,
      extras: z.record(z.enum(EXTRA_KEYS), z.boolean()),
    })
    .catch(SCOPE_PRESETS.partial.config),
  stateCode: z.custom<StateCode | null>((value) => value === null || (typeof value === "string" && isStateCode(value))).catch(null),
  adjustments: z
    .object({ localLaborPercent: z.number(), salesTaxPercent: z.number(), contingencyPercent: z.number() })
    .catch(DEFAULT_ADJUSTMENTS),
  overrides: overridesSchema.catch({}),
  ownValue: z.object({ isEdited: z.boolean(), value: amount }).catch({ isEdited: false }),
  afterValue: amount,
  saved: z.array(savedSchema).catch([]),
});

export type KitchenPlan = z.infer<typeof planSchema>;

function storageKey(propertyId: string | null): string {
  return propertyId ? `${STORAGE_KEY}:${encodeURIComponent(propertyId)}` : STORAGE_KEY;
}

/** The saved plan, or null when there is none or it cannot be read. */
export function readKitchenPlan(store: AssumptionStore, propertyId: string | null): KitchenPlan | null {
  try {
    const raw = store.getItem(storageKey(propertyId));
    if (raw === null) return null;
    const parsed = planSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/** Returns false when storage refused the write. */
export function writeKitchenPlan(store: AssumptionStore, propertyId: string | null, serialisedPlan: string): boolean {
  try {
    store.setItem(storageKey(propertyId), serialisedPlan);
    return true;
  } catch {
    return false;
  }
}
