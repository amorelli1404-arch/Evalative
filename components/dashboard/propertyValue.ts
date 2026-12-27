"use client";

/**
 * components/dashboard/propertyValue.ts
 *
 * What a property is worth and what it is listed for are two figures, and
 * they often differ. Wherever a property is shown, both go by the same name.
 */

import { useCallback } from "react";
import { listingOfProperty } from "../../lib/listings";
import type { PropertyRecord } from "../../lib/propertyRecords";
import { isSampleId } from "../../lib/sampleAgency";
import { useAgency } from "./agency/AgencyProvider";
import { formatCurrency, formatEstimate } from "./ui";

type Valued = Pick<PropertyRecord, "id" | "status" | "value">;

/** Whose figure the value is: made up, typed in by the agent, or estimated. */
export function valueLabel({ id, status }: Valued): string {
  if (isSampleId(id)) return "Sample value";
  return status === "own" ? "Value you entered" : "Estimated value";
}

/** What somebody typed in is shown to the dollar, an estimate rounded. Null when there is none. */
export function valueText({ id, status, value }: Valued): string | null {
  if (value === null) return null;
  return status === "own" && !isSampleId(id) ? formatCurrency(value) : formatEstimate(value);
}

/** The list price of a property's open listing, as text; null without one. */
export function useListPriceText(): (propertyId: string) => string | null {
  const { listings } = useAgency();
  return useCallback((propertyId) => {
    const price = listingOfProperty(listings, propertyId)?.listPrice ?? null;
    return price === null ? null : formatCurrency(price);
  }, [listings]);
}
