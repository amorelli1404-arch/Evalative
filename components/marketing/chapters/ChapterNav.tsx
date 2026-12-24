"use client";

/**
 * components/marketing/chapters/ChapterNav.tsx (homepage, below 1280px)
 *
 * Where one is, and the quick way to another place on the page. In the middle
 * of the bar stands the chapter's label ("04/07 See your dashboard") with a
 * small chevron. It opens a list of its own: Previous and Next for one chapter
 * at a time, then the seven chapters with the current one marked. The whole
 * menu stays with the menu button beside it.
 *
 * Header.tsx keeps which of the two is open, and closes either in the same
 * way: a choice, Escape, a press or the focus anywhere else. The label's
 * styles are in nav.css, the list's in chapter-nav.css. From 1280px the rail
 * does all this (ProgressRail.tsx). Without JS there is no label: which chapter
 * one is in is never known.
 */

import { useEffect, useState, type MouseEvent, type RefObject } from "react";
import { CHAPTERS, CHAPTER_COUNT_LABEL, chapterIndex, chapterLabel, chapterNumber, getChapter, type ChapterDef, type ChapterId } from "./chapters";
import "./chapter-nav.css";

export const CHAPTER_LIST_ID = "chapter-list";

/** The active chapter, or the last one while its label fades out. */
export function useLastChapter(active: ChapterId | null): ChapterId | null {
  const [shownId, setShownId] = useState<ChapterId | null>(active);
  useEffect(() => {
    if (active) setShownId(active);
  }, [active]);
  return active ?? shownId;
}

interface LabelProps {
  buttonRef: RefObject<HTMLButtonElement>;
  active: ChapterId | null;
  visible: boolean;
  expanded: boolean;
  onPress: () => void;
}

/** Fades in over 200ms after the cover; keeps the last label while fading out. */
export function ChapterLabel({ buttonRef, active, visible, expanded, onPress }: LabelProps) {
  const id = useLastChapter(active);
  return (
    <div className="header-label">
      {id ? (
        <button
          ref={buttonRef}
          type="button"
          data-chapter-label=""
          data-on={visible ? "" : undefined}
          aria-expanded={expanded}
          aria-controls={CHAPTER_LIST_ID}
          aria-label={`${chapterLabel(id)}, all chapters`}
          onClick={onPress}
          className="mk-press"
        >
          <span className="header-label__count">
            {chapterNumber(id)}
            <span>/{CHAPTER_COUNT_LABEL}</span>
          </span>
          {/* textContent reads "04/07 · See your dashboard"; the gap does the visual spacing. */}
          <span className="sr-only">{" · "}</span>
          {/* One line: below 480px the logo drops its wordmark to make room (ellipsis only as a last resort). */}
          <span className="header-label__name">{getChapter(id).name}</span>
          <span aria-hidden="true" className="nav-chevron" />
        </button>
      ) : null}
    </div>
  );
}

type Choose = (e: MouseEvent<HTMLAnchorElement>, id: ChapterId) => void;

/** One chapter back or on, with its name. At either end of the page there is only the other one. */
function StepLink({ word, to, onChoose }: { word: "Previous" | "Next"; to: ChapterDef | undefined; onChoose: Choose }) {
  if (!to) return null;
  return (
    <a href={`#${to.id}`} data-chapter-step={word.toLowerCase()} className="chapter-step" onClick={(e) => onChoose(e, to.id)}>
      <span className="chapter-step__word">
        <span aria-hidden="true" className="nav-chevron" />
        {word}
      </span>
      <span className="sr-only">{": "}</span>
      <span className="chapter-step__name">{to.name}</span>
    </a>
  );
}

interface ListProps {
  listRef: RefObject<HTMLElement>;
  active: ChapterId | null;
  open: boolean;
  onChoose: Choose;
}

export function ChapterList({ listRef, active, open, onChoose }: ListProps) {
  const id = useLastChapter(active);
  const at = id ? chapterIndex(id) : -1;
  return (
    <nav
      id={CHAPTER_LIST_ID}
      ref={listRef}
      aria-label="Chapters"
      className="nav-stock menu-sheet chapter-list"
      data-lenis-prevent=""
      data-leaving={open ? undefined : ""}
      // React 18 has no `inert` prop; as an attribute it passes through.
      {...(open ? null : ({ inert: "" } as object))}
    >
      <div className="chapter-steps">
        <StepLink word="Previous" to={CHAPTERS[at - 1]} onChoose={onChoose} />
        <StepLink word="Next" to={CHAPTERS[at + 1]} onChoose={onChoose} />
      </div>
      <ol>
        {CHAPTERS.map((ch, i) => (
          <li key={ch.id}>
            <a href={`#${ch.id}`} aria-current={i === at ? "location" : undefined} className="chapter-row" onClick={(e) => onChoose(e, ch.id)}>
              <span className="menu-row__number">{i + 1}</span>
              <span className="sr-only">{"\u00A0"}</span>
              <span className="min-w-0">{ch.name}</span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
