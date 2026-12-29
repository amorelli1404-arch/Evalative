/**
 * lib/commandSearch.ts
 *
 * Matching for the command menu. Every word typed must appear in the label
 * or its keywords; a label that starts with the text ranks first, then a
 * word in the label that does, then any other match. Equal matches keep the
 * order they were given in. Results can then be gathered under their group
 * headings, the group with the best match first, and a long group is cut.
 */

export interface CommandEntry {
  id: string;
  label: string;
  /** Other words that should find it: the section, a city, a synonym. */
  keywords?: string;
}

function score(entry: CommandEntry, words: string[], text: string): number | null {
  const label = entry.label.toLowerCase();
  const haystack = `${label} ${(entry.keywords ?? "").toLowerCase()}`;
  if (!words.every((word) => haystack.includes(word))) return null;
  if (label.startsWith(text)) return 0;
  if (label.split(/[^a-z0-9]+/).some((part) => part.startsWith(words[0]))) return 1;
  return label.includes(words[0]) ? 2 : 3;
}

export function searchCommands<T extends CommandEntry>(entries: readonly T[], query: string): T[] {
  const text = query.trim().toLowerCase();
  if (text === "") return [...entries];
  const words = text.split(/\s+/);
  return entries
    .map((entry, index) => ({ entry, index, rank: score(entry, words, text) }))
    .filter((match): match is { entry: T; index: number; rank: number } => match.rank !== null)
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map((match) => match.entry);
}

/** The same entries with each group's kept together. Groups come in the order their first entry did. */
export function gatherGroups<T extends { group: string }>(entries: readonly T[]): T[] {
  const groups = entries.map((entry) => entry.group).filter((group, index, all) => all.indexOf(group) === index);
  return groups.flatMap((group) => entries.filter((entry) => entry.group === group));
}

/** The first `most` of each group, and whether any were left out. */
export function capGroups<T extends { group: string }>(entries: readonly T[], most: number): { shown: T[]; isCut: boolean } {
  const counts = new Map<string, number>();
  const shown = entries.filter(({ group }) => {
    const count = (counts.get(group) ?? 0) + 1;
    counts.set(group, count);
    return count <= most;
  });
  return { shown, isCut: shown.length < entries.length };
}
