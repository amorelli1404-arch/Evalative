/**
 * lib/presentedValuation.ts
 *
 * What a client is shown of a valuation. Once approved, it is the copy that
 * was approved, also when the valuation was changed afterwards: that copy is
 * then out of date and says so. Before the first approval it is a draft.
 */

import { groupBy } from "./groupBy";
import type { Listing } from "./listings";
import { valueRange } from "./valuationRange";
import { sortValuations, type Valuation, type ValuationContent } from "./valuations";

type OfListing = Pick<Listing, "propertyId" | "clientId">;

export type PresentationStatus = { kind: "draft" } | { kind: "approved" | "outdated"; on: string };

export interface PresentedValuation {
  valuation: Valuation;
  content: ValuationContent;
  status: PresentationStatus;
}

export function presentedValuation(valuation: Valuation): PresentedValuation {
  const { approval, approvedOn } = valuation;
  if (approval === null) return { valuation, content: valuation, status: { kind: "draft" } };
  return { valuation, content: approval.content, status: { kind: approvedOn === null ? "outdated" : "approved", on: approval.on } };
}

/** Of the listing's property, and not another client's. */
const fits = ({ propertyId, clientId }: Pick<ValuationContent, "propertyId" | "clientId">, listing: OfListing): boolean =>
  propertyId === listing.propertyId && (clientId === null || listing.clientId === null || clientId === listing.clientId);

/** A valuation moved to another property or client after its approval: the approved copy stays with the first, and the second has a draft. */
function versionsOf(valuation: Valuation): PresentedValuation[] {
  const presented = presentedValuation(valuation);
  const { propertyId, clientId } = presented.content;
  const isMoved = propertyId !== valuation.propertyId || clientId !== valuation.clientId;
  return isMoved ? [presented, { valuation, content: valuation, status: { kind: "draft" } }] : [presented];
}

const approvedDay = ({ status }: PresentedValuation): string => (status.kind === "draft" ? "" : status.on);

/**
 * The valuation a listing is presented from: one with a value range whose
 * figures are about the listing's property and not about another client. The
 * one approved last goes first, also when it is out of date by now: an older
 * one must not take its place unnoticed. Then the draft changed last.
 */
export function valuationForListing(valuations: readonly Valuation[], listing: OfListing): PresentedValuation | null {
  const fitting = sortValuations(valuations)
    .flatMap(versionsOf)
    .filter(({ content }) => fits(content, listing) && valueRange(content).status === "ok");
  return [...fitting].sort((a, b) => approvedDay(b).localeCompare(approvedDay(a)))[0] ?? null;
}

/**
 * The valuations that can be about each property: as they are now, or as they
 * were approved. For a list of listings, so each looks through its own only.
 */
export const valuationsByProperty = (valuations: readonly Valuation[]): ReadonlyMap<string | null, readonly Valuation[]> =>
  groupBy(valuations, (valuation) => [valuation.propertyId, valuation.approval === null ? valuation.propertyId : valuation.approval.content.propertyId]);

/** The valuation to open for a listing, also one that was only started. Null when the listing's client has none of this property yet. */
export function valuationToOpen(valuations: readonly Valuation[], listing: OfListing): Valuation | null {
  const own = sortValuations(valuations).filter((valuation) => fits(valuation, listing));
  const presentedId = valuationForListing(own, listing)?.valuation.id;
  return own.find(({ id }) => id === presentedId) ?? own[0] ?? null;
}
