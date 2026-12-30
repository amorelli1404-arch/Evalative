/**
 * lib/propertyTypes.ts
 *
 * The kinds of home a file can name, however its MLS writes them. A word that
 * names none of them is not guessed at: "Residential" is every kind.
 */

export const PROPERTY_TYPES = { house: "House", townhouse: "Townhouse", condo: "Condo or apartment", multi: "Two or more units", manufactured: "Manufactured home", land: "Land" } as const;
export type PropertyType = keyof typeof PROPERTY_TYPES;
export const PROPERTY_TYPE_KEYS = Object.keys(PROPERTY_TYPES) as PropertyType[];

/** In this order: "Single Family Attached" is a townhouse, and "Manufactured house" no house. */
const WORDS: readonly (readonly [PropertyType, RegExp])[] = [
  ["manufactured", /manufactured|mobile/],
  ["multi", /multi|duplex|triplex|fourplex|quadplex|2-4|two to four/],
  ["townhouse", /town ?(house|home)|row ?(house|home)|(^|[^e])\battached/],
  ["condo", /condo|apartment|co-?op\b|\bflat\b|loft/],
  ["land", /\bland\b|\blots?\b|acreage/],
  ["house", /single|\bsfr?\b|\bhouse\b|detached|bungalow/],
];

export function readPropertyType(text: string): PropertyType | null {
  const typed = text.toLowerCase().replace(/[_]/g, " ").trim();
  return WORDS.find(([, words]) => words.test(typed))?.[0] ?? null;
}

export const asPropertyType = (value: unknown): PropertyType | null => PROPERTY_TYPE_KEYS.find((key) => key === value) ?? null;
