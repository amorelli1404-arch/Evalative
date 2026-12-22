// components/marketing/chapters/ChapterFrame.tsx
//
// The container every numbered chapter uses (build-spec §3.4 ChapterFrame,
// motion.md §6.1). No motion of its own.
//
//   <section id="verdict" data-chapter="03" data-theme="ivory"
//            aria-labelledby="verdict-title" class="chapter">
//     …ChapterIntro, the chapter body…
//     <span id="verdict-end" data-chapter-end tabindex="-1"></span>
//   </section>
//
// - With `backdrop`, the chapter's photo shows through a veil of that colour.
// - The solid background comes from `.chapter[data-theme]` in globals.css
//   (ivory #F8F6F1, white #FFFFFF, ink #1A1A1A; D5: no animated page
//   background). `.chapter` also sets `overflow-x: clip` (never `hidden`:
//   that would break position: sticky in 01 and 02).
// - data-chapter holds the two-digit number from chapters.ts and is what
//   useActiveChapter observes; the section id is the ChapterId.
// - The `{id}-end` sentinel is a skip-link target. Pass sentinel={false}
//   when the chapter renders its own `{id}-end` element (01 tours: the ink
//   end card is `#tours-end`), so the id is never duplicated.
// - `theme` defaults to the chapter's theme in chapters.ts. A chapter that
//   changes surface part-way (01: ivory opener, ink end card) paints the
//   inner block itself and may mark it with its own data-theme.

import type { CSSProperties, ReactNode } from "react";
import { chapterNumber, getChapter, type ChapterHour, type ChapterId, type ChapterTheme } from "./chapters";
import "../street.css";

/** Hours that begin behind a street of lit houses (street.css): from dusk to the last of the night. */
const STREET: readonly ChapterHour[] = ["dusk", "blue", "night", "deep", "late"];

export interface ChapterFrameProps {
  id: ChapterId;
  children: ReactNode;
  theme?: ChapterTheme;
  /** Render the `{id}-end` sentinel. Default true. */
  sentinel?: boolean;
  /** <ChapterBackdrop/>: the photo behind the whole chapter. */
  backdrop?: ReactNode;
  className?: string;
  style?: CSSProperties;
}

export default function ChapterFrame({ id, children, theme, sentinel = true, backdrop, className = "", style }: ChapterFrameProps) {
  const def = getChapter(id);
  const resolvedTheme = theme ?? def.theme;
  return (
    <section
      id={id}
      data-chapter={chapterNumber(id)}
      data-theme={resolvedTheme}
      data-hour={def.hour}
      data-layout={def.layout}
      aria-labelledby={`${id}-title`}
      className={`chapter ${backdrop ? "chapter--photo" : ""} ${resolvedTheme === "ink" ? "mk-focus-dark" : ""} ${className}`}
      style={style}
    >
      {backdrop}
      {STREET.includes(def.hour) ? (
        <div className="chapter-street" aria-hidden="true">
          <span className="chapter-street__far" />
          <span className="chapter-street__near" />
          <span className="chapter-street__lit" />
        </div>
      ) : null}
      {def.hour === "dawn" ? <div className="daybreak" aria-hidden="true" /> : null}
      {children}
      {sentinel ? <span id={`${id}-end`} data-chapter-end="" tabIndex={-1} className="block h-0 outline-none" /> : null}
    </section>
  );
}
