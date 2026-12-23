/**
 * lib/demo/testSupport.ts
 *
 * Helpers shared by the demo tests: walk every string in a builder's output
 * so labelling rules can be asserted over the whole object, not field by
 * field.
 */

export interface StringLeaf {
  path: string;
  value: string;
}

/** Every string value in a JSON-like object, with the dotted path to it. */
export function collectStrings(value: unknown, path = ""): StringLeaf[] {
  if (typeof value === "string") return [{ path, value }];
  if (Array.isArray(value)) {
    return value.reduce<StringLeaf[]>((all, item, index) => all.concat(collectStrings(item, `${path}[${index}]`)), []);
  }
  if (value !== null && typeof value === "object") {
    const record = value as Record<string, unknown>;
    return Object.keys(record).reduce<StringLeaf[]>(
      (all, key) => all.concat(collectStrings(record[key], path ? `${path}.${key}` : key)),
      [],
    );
  }
  return [];
}

const PROVIDER_NAMES = ["RentCast", "Realtor.com", "FEMA", "Census", "FHFA", "Freddie Mac", "Bureau of Labor"];

/** Strings that name a data provider without also saying "Sample data" or "Demo". */
export function unlabelledProviderMentions(value: unknown): StringLeaf[] {
  return collectStrings(value).filter(
    (leaf) => PROVIDER_NAMES.some((name) => leaf.value.indexOf(name) !== -1) && !/Sample data|Demo/.test(leaf.value),
  );
}

/** Strings under a key called `attribution` or `source` (any depth). */
export function attributionStrings(value: unknown): StringLeaf[] {
  return collectStrings(value).filter((leaf) => /(^|\.)(attribution|source)$/.test(leaf.path));
}
