"use client";

/**
 * components/marketing/ProgressRail.tsx (homepage only)
 *
 * The desktop chapter rail (build-spec §4.2). From 1280px up only: below
 * that the content starts 48px from the viewport edge and a fixed rail
 * would sit on the first column, so the header's chapter label + segmented
 * bar take over (§4.3, Header.tsx).
 *
 * - <nav aria-label="Chapters"><ol> of one link per chapter, in the DOM after the header
 *   and before <main>, so the tab order is skip link -> header -> rail ->
 *   main. Numbers and names come from chapters.ts (array order).
 * - One hairline each (nav.css): the active one is longer and fills with gold as
 *   one reads (scaleX(progress)), those already read stay gold.
 *   aria-current="location" on the active one. No aria-live on scroll.
 * - Name: from 1560px the active name is always shown, wrapping inside the
 *   left gutter so it never reaches the content column. Any item shows its
 *   name on a chip on hover or focus. The link's accessible name is always
 *   "03 Fly through a home" (WCAG 2.5.3).
 * - Theme follows what is painted under the rail (sampled at its top,
 *   middle and bottom): dark on ink, light on ivory/white. Where it
 *   straddles two backgrounds or sits on a photo, it gets an 88% ink backing:
 *   text on it stays above 4.5:1 over a white picture.
 * - Hidden over the cover and the footer and while a dialog is open; it
 *   fades in (280ms) just after chapter 01 crosses the middle. :focus-within always
 *   shows it, so a keyboard user never tabs into an invisible control.
 *   Hidden in print.
 * - No JS: not shown (nav.css); the menu has the same links.
 * - Click: smooth scroll (instant under reduced motion), focus the
 *   chapter h2 when the scroll ends, pushState the hash (click only).
 */

import { useEffect, useRef, useState, type MouseEvent, type RefObject } from "react";
import { CHAPTERS, chapterIndex, chapterNumber, isChapterId, type ChapterId } from "./chapters/chapters";
import { followChapters, useActiveChapter } from "./chapters/useActiveChapter";
import { onScrollFrame } from "./light/clock";
import { flyTo } from "./light/scroll";
import "./nav.css";

const REDUCE_QUERY = "(prefers-reduced-motion: reduce)";

/* ------------------------------------------------------------------ */
/* Shared helpers (also used by Header.tsx and Hero.tsx)               */
/* ------------------------------------------------------------------ */

/** Move focus to `target` once the page has stopped scrolling (scrollend, else a short idle; 700ms if nothing scrolls). */
function focusAfterScroll(target: HTMLElement) {
  let done = false;
  let idle = 0;
  const finish = () => {
    if (done) return;
    done = true;
    window.clearTimeout(idle);
    window.clearTimeout(cap);
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("scrollend", finish);
    if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
    target.focus({ preventScroll: true });
  };
  const onScroll = () => {
    window.clearTimeout(idle);
    idle = window.setTimeout(finish, 150);
  };
  idle = window.setTimeout(finish, 700);
  const cap = window.setTimeout(finish, 5000);
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("scrollend", finish);
}

/**
 * Scroll to a chapter (or any in-page id), then focus its h2 (`{id}-title`,
 * tabIndex -1, no ring on programmatic focus). Smooth unless reduced motion
 * is on. Pushes the hash to history (click only, never on passive scroll).
 * Returns false when the target isn't on this page, so callers can let the
 * link's default navigation happen.
 */
export function scrollToChapter(id: string, { pushHash = true }: { pushHash?: boolean } = {}): boolean {
  if (typeof document === "undefined") return false;
  const section = document.getElementById(id);
  if (!section) return false;
  const reduce = window.matchMedia(REDUCE_QUERY).matches;
  if (pushHash && window.location.hash !== `#${id}`) {
    window.history.pushState(window.history.state, "", `#${id}`);
  }
  if (reduce) section.scrollIntoView({ block: "start" });
  // A chapter's own heading sits far below its edge, and so does that of a part marked data-flush; any other target stops under the header.
  else void flyTo(section, isChapterId(id) || section.hasAttribute("data-flush") ? 0 : -104);
  focusAfterScroll(document.getElementById(`${id}-title`) ?? section);
  return true;
}

/** True for clicks that should keep the browser's default (new tab, new window, download). */
export function isModifiedClick(e: MouseEvent): boolean {
  return e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey;
}

/* ------------------------------------------------------------------ */
/* Rail-only state                                                     */
/* ------------------------------------------------------------------ */

type Tone = "light" | "dark";
type Under = { tone: Tone; mixed: boolean };
type Sample = Tone | "media";

/** Relative luminance (sRGB) of an "rgb(a)(r, g, b[, a])" string, with its alpha. */
function parseColor(c: string): { lum: number; alpha: number } | null {
  const m = /rgba?\(([^)]+)\)/.exec(c);
  if (!m) return null;
  const [r, g, b, a = "1"] = m[1].split(/[ ,/]+/).filter(Boolean);
  const lin = (v: string) => {
    const s = Number(v) / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return { lum: 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b), alpha: Number(a) };
}

/**
 * What is actually painted under one point: the first hit (outside the
 * rail) that is a photo/video, or has a mostly opaque solid background.
 * Gradient scrims and (mostly) transparent layers are skipped. Hit testing
 * respects clip-path.
 */
function paintedAt(rail: HTMLElement, x: number, y: number): Sample {
  const hits = document.elementsFromPoint(x, y).filter((el) => !rail.contains(el));
  const shown = (el: Element) => {
    let o = 1;
    for (let n: Element | null = el; n && o >= 0.5; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (n === el && cs.visibility === "hidden") return false;
      o *= Number(cs.opacity);
    }
    return o >= 0.5;
  };
  for (const el of hits) {
    if (!shown(el)) continue;
    // Backdrops take no pointer events, so the clear part of one is marked by hand (chapter 01's opener).
    if (el.hasAttribute("data-clear-photo")) return "media";
    if (el instanceof HTMLImageElement || el instanceof HTMLVideoElement || el instanceof HTMLCanvasElement) return "media";
    const bg = parseColor(getComputedStyle(el).backgroundColor);
    if (bg && bg.alpha >= 0.5) return bg.lum < 0.2 ? "dark" : "light";
  }
  return hits[0]?.closest<HTMLElement>("[data-theme]")?.dataset.theme === "ink" ? "dark" : "light";
}

/** From here on the rail is on the screen (nav.css). */
const WIDE = "(min-width: 1280px)";
/** The tone is sampled this often while scrolling (elementsFromPoint forces style and layout). */
const SAMPLE_THROTTLE_MS = 120;

/**
 * The tone under the rail, sampled at the rail's x near its top, middle and
 * bottom at most every 120 ms while scrolling, and whenever the active
 * chapter changes (only a change re-renders). When the rail straddles two
 * backgrounds (the cover's edge) or sits on a photo,
 * `mixed` puts it on an 88% ink backing, so it reads
 * everywhere. Always from a timer, so never in the middle of a frame
 * that has just been written. Not sampled while the rail is out of sight (with
 * the keyboard in it, it is in sight).
 */
function useThemeUnderRail(railRef: RefObject<HTMLElement>, active: ChapterId | null, shown: boolean): Under {
  const [under, setUnder] = useState<Under>({ tone: "light", mixed: false });
  const state = useRef({ shown });
  state.current = { shown };
  const sampleRef = useRef<() => void>(() => undefined);
  useEffect(() => {
    const wide = window.matchMedia(WIDE);
    const rail = railRef.current;
    let timer = 0;
    const idle = () => !wide.matches || !(state.current.shown || rail?.contains(document.activeElement));
    const sample = () => {
      if (!rail || idle() || typeof document.elementsFromPoint !== "function") return;
      const r = rail.getBoundingClientRect();
      if (r.height < 1) return;
      const x = Math.max(1, Math.round(r.left + Math.min(r.width, 44) / 2));
      const ys = [r.top + 8, r.top + r.height / 2, r.bottom - 8].map((v) => Math.min(window.innerHeight - 1, Math.max(0, Math.round(v))));
      const samples = ys.map((y) => paintedAt(rail, x, y));
      const mixed = samples.some((t) => t !== samples[0]) || samples[0] === "media";
      const tone: Tone = mixed ? "dark" : (samples[0] as Tone);
      setUnder((prev) => (prev.tone === tone && prev.mixed === mixed ? prev : { tone, mixed }));
    };
    sampleRef.current = sample;
    sample();
    const stop = onScrollFrame(() => {
      if (timer || idle()) return;
      timer = window.setTimeout(() => {
        timer = 0;
        sample();
      }, SAMPLE_THROTTLE_MS);
    });
    rail?.addEventListener("focusin", sample);
    return () => {
      stop();
      rail?.removeEventListener("focusin", sample);
      window.clearTimeout(timer);
      sampleRef.current = () => undefined;
    };
  }, [railRef]);
  // A chapter change, or coming into sight: at once (no throttle lag), but in a task of its own.
  useEffect(() => {
    const id = window.setTimeout(() => sampleRef.current(), 0);
    return () => window.clearTimeout(id);
  }, [active, shown]);
  return under;
}

/** A modal dialog is open (Clerk renders an aria-modal dialog). */
function useDialogOpen(railRef: RefObject<HTMLElement>): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const check = () => {
      const rail = railRef.current;
      setOpen(Boolean(rail?.closest("[inert]")) || Boolean(document.querySelector('[aria-modal="true"], dialog[open]')));
    };
    check();
    const children = new MutationObserver(check);
    children.observe(document.body, { childList: true });
    const attrs = new MutationObserver(check);
    attrs.observe(document.body, { subtree: true, attributes: true, attributeFilter: ["inert", "aria-modal", "open"] });
    return () => {
      children.disconnect();
      attrs.disconnect();
    };
  }, [railRef]);
  return open;
}

/* ------------------------------------------------------------------ */
/* Component                                                           */
/* ------------------------------------------------------------------ */

export default function ProgressRail() {
  const railRef = useRef<HTMLElement>(null);
  const tracks = useRef<(HTMLSpanElement | null)[]>([]);
  const { active, begun, overEnd } = useActiveChapter();
  const dialogOpen = useDialogOpen(railRef);

  const activeIndex = active ? chapterIndex(active) : -1;
  // In 01 it waits a little longer, until the cover's headline and button have scrolled past it.
  const shown = active !== null && !overEnd && (activeIndex > 0 || begun);
  const under = useThemeUnderRail(railRef, active, shown);
  // An ink backing wherever the rail straddles two backgrounds or sits on a photo.
  const panel = under.mixed;
  const dark = panel || under.tone === "dark";
  useEffect(() => followChapters(tracks.current, window.matchMedia(WIDE)), []);

  const onClick = (e: MouseEvent<HTMLAnchorElement>, id: ChapterId) => {
    if (isModifiedClick(e)) return;
    if (scrollToChapter(id)) e.preventDefault();
  };

  // Visibility: hidden (but focusable via :focus-within) over the cover and
  // the footer; gone while a dialog is open. The html.js scope keeps the
  // no-JS list visible.
  const visibility = !shown
    ? "[html.js_&]:opacity-0 [html.js_&]:pointer-events-none focus-within:!opacity-100 focus-within:!pointer-events-auto"
    : "opacity-100";

  return (
    <nav
      ref={railRef}
      aria-label="Chapters"
      data-progress-rail=""
      data-tone={dark ? "dark" : "light"}
      className={`photo-tones fixed left-4 top-1/2 z-40 hidden -translate-y-1/2 transition-opacity duration-[280ms] ease-ui print:!hidden min-[1440px]:left-6 xl:block ${dark ? "mk-focus-dark" : ""} ${visibility}`}
      style={{ visibility: dialogOpen ? "hidden" : undefined }}
    >
      {/* Without JS its tone and place are never known, so it is not there (nav.css); the menu has the same links. */}
      <div
        data-rail-backing=""
        data-panel={panel ? "" : undefined}
        className="rail"
      >
        <ol>
          {CHAPTERS.map((ch, i) => {
            const isActive = i === activeIndex;
            return (
              <li key={ch.id}>
                <a href={`#${ch.id}`} aria-current={isActive ? "location" : undefined} onClick={(e) => onClick(e, ch.id)}>
                  <span aria-hidden="true" className="rail-line">
                    <span ref={(el) => void (tracks.current[i] = el)} data-rail-track="" />
                  </span>
                  <span data-rail-numeral="">{chapterNumber(ch.id)}</span>
                  <span className="sr-only">{"\u00A0"}</span>
                  {/* Always in the accessibility tree: it is part of the link's name. */}
                  <span data-rail-label={ch.id}>{ch.name}</span>
                </a>
              </li>
            );
          })}
        </ol>
      </div>
    </nav>
  );
}

/** Exposed for tests and the header: the chapter id for an in-page hash ("#pricing" or "/#pricing"). */
export function chapterIdFromHref(href: string): ChapterId | null {
  const hash = href.slice(href.indexOf("#") + 1);
  return href.includes("#") && isChapterId(hash) ? hash : null;
}
