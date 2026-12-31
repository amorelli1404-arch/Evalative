/**
 * components/dashboard/valuations/homeChange.ts
 *
 * What a valuation's property form saves when its address becomes another
 * home's, or goes back to the one it was.
 */

import type { ValuationDetails, ValuationProperty } from "../../../lib/valuations";

const FIGURES = ["sqft", "bedrooms", "bathrooms", "yearBuilt"] as const;

/** Another saved property was chosen, and it filled in the fields. */
export const isFilledIn = (details: ValuationDetails, start: ValuationDetails): boolean => details.propertyId !== null && details.propertyId !== start.propertyId;

/** A field that cannot be read leaves the figure as it was. */
export const withReadable = (details: ValuationDetails, start: ValuationDetails, unread: readonly (keyof ValuationProperty)[]): ValuationDetails =>
  ({ ...details, property: unread.reduce<ValuationProperty>((all, key) => ({ ...all, [key]: start.property[key] }), details.property) });

/** The property type is still the one entered for the old home. */
const isTypeKept = (details: ValuationDetails, start: ValuationDetails): boolean => start.property.propertyType !== undefined && start.property.propertyType === details.property.propertyType;

/** With a typed address, the size, rooms and saved property are still the old home's, except where the agent changed them. */
export function asNewHome(details: ValuationDetails, start: ValuationDetails): ValuationDetails {
  if (isFilledIn(details, start)) return details;
  const property = FIGURES.reduce<ValuationProperty>((all, key) => (all[key] === start.property[key] ? { ...all, [key]: null } : all), details.property);
  return { ...details, property: isTypeKept(details, start) ? { ...property, propertyType: undefined } : property, propertyId: null };
}

/** The old address was typed again after another saved property was chosen: what that one filled in goes too. */
export const asOldHome = (details: ValuationDetails, start: ValuationDetails): ValuationDetails =>
  details.propertyId !== start.propertyId ? { ...start, agent: details.agent } : details;

/** Everything a different home would lose, by name. */
export function lostFigures(figures: readonly string[], details: ValuationDetails, start: ValuationDetails): string[] {
  const hasSize = FIGURES.some((key) => start.property[key] !== null && start.property[key] === details.property[key]);
  if (isFilledIn(details, start)) return [...figures];
  return [...figures, ...(hasSize ? ["size, rooms and year built"] : []), ...(isTypeKept(details, start) ? ["property type"] : [])];
}
