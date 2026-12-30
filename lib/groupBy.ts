/**
 * lib/groupBy.ts
 *
 * Things by what they are about, in the order they came. An agency can have
 * tens of thousands of records: looking through all of them for each one of
 * another list takes minutes, and a look-up takes no time.
 */

/** Each thing under every one of its keys; the same key twice counts once. */
export function groupBy<T, K>(list: readonly T[], keysOf: (item: T) => readonly K[]): ReadonlyMap<K, readonly T[]> {
  const groups = new Map<K, T[]>();
  list.forEach((item) => {
    new Set(keysOf(item)).forEach((key) => {
      // Added to in place: a copy for each of thousands under one key would take long.
      const known = groups.get(key);
      if (known === undefined) groups.set(key, [item]);
      else known.push(item);
    });
  });
  return groups;
}
