/**
 * lib/propertyTypes.ts
 *
 * One list of property types, whatever a file or a lookup calls them. A word
 * that is not recognized is no type at all: it never rules a home out.
 */

import { PROPERTY_TYPE_OPTIONS } from "./propertyFacts";

export type PropertyType = (typeof PROPERTY_TYPE_OPTIONS)[number];

/** In this order: "townhouse condo" is a townhouse, and "attached single family" says too little to be either. */
const NAMES: readonly (readonly [RegExp, PropertyType | null])[] = [
  // "Condo/Townhouse" is one class for both, so it does not say which of the two a home is.
  [/(condo|co-?op)[a-z]*\s*(\/|,|&|\bor\b|\band\b)\s*town|town ?(house|home)s?\s*(\/|,|&|\bor\b|\band\b)\s*(condo|co-?op)/, null],
  [/town ?(house|home)|row ?(house|home)|^th$/, "Townhouse"],
  [/condo|co-?op/, "Condo"],
  [/multi|duplex|triplex|fourplex|quadruplex|(2|3|4|two|three|four)[- ](unit|family)/, "Multi-family"],
  [/manufactured|mobile/, "Manufactured home"],
  [/^(vacant |residential |unimproved )*(land|lots?)\b|vacant/, "Land"],
  [/\battached/, null],
  [/single[- ]?family|^sfr$|^sfh$|^sf$|detached/, "Single-family home"],
];

export function readPropertyType(text: string | null | undefined): PropertyType | null {
  const typed = (text ?? "").trim().toLowerCase();
  if (typed === "") return null;
  const same = PROPERTY_TYPE_OPTIONS.find((option) => option.toLowerCase() === typed);
  // "Other" tells nothing two homes could be compared by.
  if (same !== undefined) return same === "Other" ? null : same;
  return NAMES.find(([name]) => name.test(typed))?.[1] ?? null;
}

/** Those a home can be told apart by. */
export const KNOWN_TYPES: readonly PropertyType[] = PROPERTY_TYPE_OPTIONS.filter((option) => option !== "Other");

/** Both are known and they differ. */
export const isOtherType = (a: string | null | undefined, b: string | null | undefined): boolean => {
  const [one, other] = [readPropertyType(a), readPropertyType(b)];
  return one !== null && other !== null && one !== other;
};
