/**
 * lib/kitchenRenovation/planStorage.ts
 *
 * What the second of a property's before and after photos shows, kept in
 * this browser per property. It lives in the record the former kitchen
 * planner wrote. The rest of that record is no longer read, and is carried
 * over untouched.
 */

import type { AssumptionStore } from "../assumptionStorage";

const STORAGE_KEY = "evalative.dashboard.kitchenPlan.v1";

/** What the second of the before and after photos shows. */
export const AFTER_PHOTO_KINDS = ["finished", "inspiration", "concept"] as const;
export type AfterPhotoKind = (typeof AFTER_PHOTO_KINDS)[number];

/** Null is the sample property. */
export function kitchenPlanKey(propertyId: string | null): string {
  return propertyId ? `${STORAGE_KEY}:${encodeURIComponent(propertyId)}` : STORAGE_KEY;
}

/** The stored record as it is, or null when there is none or it cannot be read. */
function readRecord(store: Pick<AssumptionStore, "getItem">, propertyId: string): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(store.getItem(kitchenPlanKey(propertyId)) ?? "null");
    return typeof parsed === "object" && parsed !== null && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** Undefined until the user has said what the photo shows. */
export function readAfterPhotoKind(store: Pick<AssumptionStore, "getItem">, propertyId: string): AfterPhotoKind | undefined {
  const stored = readRecord(store, propertyId)?.afterPhotoKind;
  return AFTER_PHOTO_KINDS.find((kind) => kind === stored);
}

/** Records what the second photo shows, leaving the rest of the record as it is. False when storage refused. */
export function writeAfterPhotoKind(store: AssumptionStore, propertyId: string, kind: AfterPhotoKind | undefined): boolean {
  const record = readRecord(store, propertyId);
  if (record === null && kind === undefined) return true;
  try {
    store.setItem(kitchenPlanKey(propertyId), JSON.stringify({ ...record, afterPhotoKind: kind }));
    return true;
  } catch {
    return false;
  }
}
