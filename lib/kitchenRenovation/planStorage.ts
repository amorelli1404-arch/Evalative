/**
 * lib/kitchenRenovation/planStorage.ts
 *
 * The kitchen plan, remembered in this browser per property. Photos are left
 * out: they exist only as links into the open tab. A damaged field falls back
 * to its starting value instead of losing the whole plan.
 */

import { z } from "zod";
import type { AssumptionStore } from "../assumptionStorage";
import { COLOR_KEYS, LOOK_KEYS } from "./conceptBrief";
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

const configSchema = z.object({
  quality: z.enum(QUALITY_TIERS),
  cabinets: z.enum(["retain", "repaint", "reface", "stock", "semi_custom", "custom"]),
  worktop: z.enum(["retain", "laminate", "wood", "quartz", "granite", "marble", "porcelain"]),
  flooring: z.enum(["retain", "ceramic", "porcelain", "stone", "engineered_wood", "vinyl"]),
  layoutChange: flag,
  extras: z.record(z.enum(EXTRA_KEYS), z.boolean()),
});

/** What the second of the before and after photos shows. */
export const AFTER_PHOTO_KINDS = ["finished", "inspiration", "concept"] as const;
export type AfterPhotoKind = (typeof AFTER_PHOTO_KINDS)[number];

const savedSchema = z.object({
  id: z.string(),
  name: z.string(),
  low: z.number(),
  expected: z.number(),
  high: z.number(),
  weeks: z.string(),
  valueAdded: z.number().nullable(),
  roiPercent: z.number().nullable(),
  /** The choices behind the figures. Options saved by an earlier version have none. */
  config: configSchema.optional().catch(undefined),
});

const planSchema = z.object({
  description: z.string().catch(""),
  assessment: z
    .object({ cabinets: condition, worktops: condition, flooring: condition, walls: condition, plumbing: condition, electrical: condition })
    .catch(EMPTY_ASSESSMENT),
  measurements: z
    .object({ floorAreaSqFt: amount, cabinetRunFt: amount, countertopAreaSqFt: amount, backsplashAreaSqFt: amount, ceilingHeightFt: amount, lightFixtures: amount })
    .catch({}),
  config: configSchema.catch(SCOPE_PRESETS.partial.config),
  stateCode: z.custom<StateCode | null>((value) => value === null || (typeof value === "string" && isStateCode(value))).catch(null),
  adjustments: z
    .object({ localLaborPercent: z.number(), salesTaxPercent: z.number(), contingencyPercent: z.number() })
    .catch(DEFAULT_ADJUSTMENTS),
  overrides: overridesSchema.catch({}),
  ownValue: z.object({ isEdited: z.boolean(), value: amount }).catch({ isEdited: false }),
  afterValue: amount,
  saved: z.array(savedSchema).catch([]),
  /** What the user wants to spend. */
  targetBudget: amount,
  look: z.enum(LOOK_KEYS).optional().catch(undefined),
  colors: z.enum(COLOR_KEYS).optional().catch(undefined),
  afterPhotoKind: z.enum(AFTER_PHOTO_KINDS).optional().catch(undefined),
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

const withoutPhotoKind = (plan: KitchenPlan): string => JSON.stringify(planSchema.parse({ ...plan, afterPhotoKind: undefined }));

/** False for no plan, and for one that holds only the kind of a photo: nothing about the kitchen was chosen yet. */
export function hasPlanChoices(plan: KitchenPlan | null): boolean {
  return plan !== null && withoutPhotoKind(plan) !== withoutPhotoKind(planSchema.parse({}));
}

/** Records what the second photo shows on the home's plan, leaving the rest as it is. False when storage refused. */
export function writeAfterPhotoKind(store: AssumptionStore, propertyId: string, kind: AfterPhotoKind | undefined): boolean {
  const plan = readKitchenPlan(store, propertyId);
  if (plan === null && kind === undefined) return true;
  return writeKitchenPlan(store, propertyId, JSON.stringify({ ...plan, afterPhotoKind: kind }));
}
