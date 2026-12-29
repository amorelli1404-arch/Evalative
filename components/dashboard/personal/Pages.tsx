"use client";

/** components/dashboard/personal/Pages.tsx: a long list of the settings, one page of 25 at a time. */

import { SecondaryButton } from "../cards";
import { COLORS, TYPE } from "../theme";

export const PAGE = 25;

/** Where the page on screen starts. What was taken off the list may have emptied the last one. */
export const firstOnPage = (wantedFirst: number, count: number): number => Math.min(wantedFirst, Math.max(0, Math.ceil(count / PAGE) - 1) * PAGE);

export default function Pages({ first, count, onFirst }: { first: number; count: number; onFirst: (first: number) => void }) {
  if (count <= PAGE) return null;
  // Not disabled at the ends, which would lose the keyboard's place; a busy button takes no press either.
  return (
    <div className="flex flex-wrap items-center gap-3">
      <SecondaryButton size="md" isBusy={first === 0} onClick={() => onFirst(first - PAGE)}>Previous</SecondaryButton>
      <SecondaryButton size="md" isBusy={first + PAGE >= count} onClick={() => onFirst(first + PAGE)}>Next</SecondaryButton>
      <span role="status" style={{ ...TYPE.body, color: COLORS.inkMuted }}>{(first + 1).toLocaleString("en-US")} to {Math.min(first + PAGE, count).toLocaleString("en-US")} of {count.toLocaleString("en-US")}</span>
    </div>
  );
}
