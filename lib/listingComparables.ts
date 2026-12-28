/**
 * lib/listingComparables.ts
 *
 * The homes a listing is compared with, each counted once. A home that was
 * looked up and typed in as well is counted as the agent typed it: they may
 * know what it sold for, where the lookup only has what it asked.
 */

import { splitAddress } from "./addressLine";
import type { PricingComparable } from "./pricingStrategy";
import { addressKey } from "./valuations";

/** A unit, lot or building with its number or letter. "Suite Street" and "Miami, FL 33101" have none. */
const UNIT = /(?:\b(?:unit|apt|apartment|suite|ste|lot|bldg|building|trlr|trailer|floor|room|rm|ph|penthouse|space)\b\.?\s*#?|#)\s*([a-z]?\d[a-z0-9-]*|[a-z])\b/gi;

export const unitsOf = (address: string): string => Array.from(address.matchAll(UNIT), ([, unit]) => unit.toLowerCase()).join(" ");
const withoutUnits = (address: string): string => address.replace(UNIT, " ");
/** The words as they are compared, whether or not commas stood between them. */
const wordsOf = (parts: readonly string[]): string => addressKey(parts.join(" ").replace(/,/g, " "));
const differ = (a: string, b: string): boolean => a !== "" && b !== "" && a !== b;

/**
 * Whether the typed address is this looked-up one. The lookup writes its commas,
 * so its street is certain; a typed "12 Oak St Austin TX" is held against that
 * street with its city, and never cut by guessing. After a typed comma only
 * another ZIP code or state makes it another home: all are near one property,
 * and a town can go by two names.
 */
function isSameHome(typed: string, found: string): boolean {
  if (unitsOf(typed) !== unitsOf(found)) return false;
  const { street, city, state, zip } = splitAddress(withoutUnits(found)).parts;
  if (street === "") return false;
  const line = withoutUnits(typed);
  const own = splitAddress(line).parts;
  if (differ(own.zip.slice(0, 5), zip.slice(0, 5)) || differ(own.state.toUpperCase(), state.toUpperCase())) return false;
  const typedStreet = line.split(",").find((piece) => piece.trim() !== "") ?? "";
  if (wordsOf([typedStreet]) === wordsOf([street])) return true;
  const spellings = [[street, city], [street, city, state], [street, city, state, zip.slice(0, 5)], [street, zip.slice(0, 5)]];
  const typedLine = wordsOf([line.replace(/(\d{5})-\d{4}\s*$/, "$1")]);
  return spellings.some((parts) => wordsOf(parts) === typedLine);
}

export interface JoinedComparables {
  /** The agent's own first, then the looked-up ones they did not type in. */
  comparables: PricingComparable[];
  /** The addresses of the looked-up homes that are left out, for a line on the page. */
  replaced: string[];
}

export function joinComparables(entered: readonly PricingComparable[], found: readonly PricingComparable[]): JoinedComparables {
  const isTyped = ({ address }: PricingComparable): boolean => entered.some((own) => isSameHome(own.address, address));
  return { comparables: [...entered, ...found.filter((comp) => !isTyped(comp))], replaced: found.filter(isTyped).map(({ address }) => address) };
}
