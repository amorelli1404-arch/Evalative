/**
 * lib/remember.ts
 *
 * The answers for what was asked before. A big agency has tens of thousands of
 * records and only a few hundred different days among them. Only for answers
 * that never change, and only for days: nothing of a client is held on to.
 */

const MOST_KEPT = 20_000;

/** The same function, that works each answer out once. It starts over when it holds too many. */
export function remember<A extends readonly (string | number)[], T>(work: (...about: A) => T): (...about: A) => T {
  const known = new Map<string, T>();
  return (...about) => {
    const key = about.join("|");
    const found = known.get(key);
    if (found !== undefined) return found;
    if (known.size >= MOST_KEPT) known.clear();
    const answer = work(...about);
    known.set(key, answer);
    return answer;
  };
}
