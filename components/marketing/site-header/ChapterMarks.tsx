"use client";

// components/marketing/site-header/ChapterMarks.tsx
//
// Two quiet marks of where one is on the homepage. The rail, the chapter's
// label and the headings say the same to screen readers.

import { useEffect, useRef } from "react";
import { useLastChapter } from "../chapters/ChapterNav";
import { CHAPTERS, getChapter, type ChapterId } from "../chapters/chapters";
import { followChapters } from "../chapters/useActiveChapter";

/** The chapter's name beside the logo, as at the head of a book's page. */
export function RunningHead({ active, visible }: { active: ChapterId | null; visible: boolean }) {
  const id = useLastChapter(active);
  return (
    <span aria-hidden="true" className="header-running" data-on={visible ? "" : undefined}>
      {id ? <span key={id}>{getChapter(id).name}</span> : null}
    </span>
  );
}

/**
 * The progress bar on the bar's lower edge, below 1280px: one segment for each
 * chapter. Those already read are gold, the active one fills with
 * scaleX(progress). Its own fixed layer, moved to the top of the screen while
 * the header is hidden.
 */
export function ChapterBar({ visible, headerHidden }: { visible: boolean; headerHidden: boolean }) {
  const lines = useRef<(HTMLSpanElement | null)[]>([]);
  useEffect(() => followChapters(lines.current, window.matchMedia("(max-width: 1279.98px)")), []);
  return (
    <div aria-hidden="true" data-chapter-bar="" data-on={visible ? "" : undefined} data-up={headerHidden ? "" : undefined} className="chapter-bar">
      {CHAPTERS.map((ch, i) => (
        <span key={ch.id} data-bar-segment="">
          <span ref={(el) => void (lines.current[i] = el)} />
        </span>
      ))}
    </div>
  );
}
