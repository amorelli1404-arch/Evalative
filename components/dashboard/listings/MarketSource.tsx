"use client";

/**
 * components/dashboard/listings/MarketSource.tsx
 *
 * What stands beside every figure made from comparables: whether their
 * prices are asked or sold for, where they come from, and, when there are
 * none, why.
 */

import type { PropertyRecord } from "../../../lib/propertyRecords";
import { comparablePriceNote } from "../../../lib/pricingStrategy";
import type { ListingMarket } from "../agency/useListingMarket";
import { DataTag, ErrorState } from "../states";
import { COLORS, TYPE } from "../theme";

export function MarketSource({ market }: { market: ListingMarket }) {
  const { comparables, source } = market;
  if (comparables.length === 0) return null;
  const isSample = comparables.some((comp) => comp.source === "sample");
  const from = [
    comparables.some((comp) => comp.source === "lookup") ? source : null,
    isSample ? "comparables made up for the sample" : null,
    comparables.some((comp) => comp.source === "entered") ? "comparables entered by the agent" : null,
  ].filter((part): part is string => part !== null).join("; ");
  return (
    <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
      {isSample && <DataTag kind="Sample data" />}
      <span className="min-w-0">{comparablePriceNote(comparables)} Source: {from}.</span>
    </p>
  );
}

/** Why there is nothing to compare with, and what the agent can do about it. */
export function missingComparables(record: PropertyRecord | null): string {
  if (record?.status === "synced") return "The lookup found no comparable listings near this property. Add them from your MLS below.";
  if (record?.status === "failed") return "The lookup of this property did not finish, so there are no comparables. Try it again under All properties, or add them from your MLS below.";
  if (record !== null && record.status !== "own") return "The property has not been looked up yet, so there are no comparables. Add them from your MLS below.";
  return "Comparables are looked up for a property added by its address. For this one, add them from your MLS below.";
}

export function MarketFailed() {
  return <ErrorState message="The looked-up comparables could not be loaded.">Anything you entered yourself is still here. Reload the page to try again.</ErrorState>;
}
