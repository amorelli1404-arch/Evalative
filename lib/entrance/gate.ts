/** lib/entrance/gate.ts -- when the entrance plays: once per visit, on the way in, and never in anyone's way. */

export const ENTRANCE_SEEN_KEY = "evalative.dashboard.entranceSeen.v1";

export interface EntranceConditions {
  /** The address's query string, with or without its "?". */
  search: string;
  hash: string;
  hasSeen: boolean;
  prefersReducedMotion: boolean;
  savesData: boolean;
}

/** A link to a certain view, or a return from checkout, goes straight there. */
export function shouldPlayEntrance({ search, hash, hasSeen, prefersReducedMotion, savesData }: EntranceConditions): boolean {
  if (hasSeen || prefersReducedMotion || savesData || hash !== "") return false;
  const params = Array.from(new URLSearchParams(search));
  return params.every(([key, value]) => key === "view" && value === "home");
}
