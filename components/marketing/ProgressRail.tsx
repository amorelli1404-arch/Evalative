"use client";

/**
 * components/marketing/ProgressRail.tsx (homepage only)
 *
 * The desktop chapter rail (build-spec §4.2). From 1280px up only: below
 * that the content starts 48px from the viewport edge and a fixed rail
 * would sit on the first column, so the header's chapter label + segmented
 * bar take over (§4.3, Header.tsx).
 *
 * - <nav aria-label="Chapters"><ol> of 8 links, in the DOM after the header
 *   and before <main>, so the tab order is skip link -> header -> rail ->
 *   main. Numbers and names come from chapters.ts (array order).
 * - Active item: numeral in ink/onDark at 600, a 2px gold track filling
 *   with scaleY(progress) and aria-current="location". Done chapters keep
 *   a full gold tick; upcoming ones are hairline only (shape and weight
 *   change as well as colour). No aria-live on scroll.
 * - Name: from 1440px the active name is always shown (mono 12px,
 *   uppercase, wrapping inside the left gutter so it never reaches the
 *   content column). 1280–1439px: a chip flags out for 1.6s on each
 *   chapter change. Any item shows its chip on hover or focus. The link's
 *   accessible name is always "03 Get your verdict" (WCAG 2.5.3).
 * - Theme follows what is painted under the rail (sampled at its top,
 *   middle and bottom): dark on ink, light on ivory/white. Where it
 *   straddles two backgrounds or sits on a photo, and while the 01 film
 *   track is active (evalative:cinema), it gets an 88% ink backing.
 * - Hidden over the cover and the footer and while a dialog is open; it
 *   fades in (280ms) just after 01 crosses the middle. :focus-within always
 *   shows it, so a keyboard user never tabs into an invisible control.
 *   Hidden in print.
 * - Inside the film track the spec asks for 60% opacity. Group opacity
 *   lets 40% of a bright frame through, which caps text contrast below
 *   4.5:1 whatever the colours, so instead the rail sits on an 88% ink
 *   panel (onDarkMuted numerals ≈ 4.9:1 over a white frame), its decorative
 *   hairlines drop to 60%, and the name keeps its chip background.
 * - No JS: a plain list of links with no active state (the hide rules are
 *   scoped to html.js, set before first paint).
 * - Click: smooth scroll (instant under reduced motion), focus the
 *   chapter h2 when the scroll ends, pushState the hash (click only).
 */

import { useEffect, useRef, useState, type MouseEvent, type RefObject } from "react";
import { MARKETING_COLORS as C, MARKETING_FONT as F } from "./tokens";
import { CHAPTERS, chapterIndex, chapterNumber, isChapterId, type ChapterId } from "./chapters/chapters";
import { useActiveChapter } from "./chapters/useActiveChapter";
import { flyTo } from "./light/scroll";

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
  else void flyTo(section, 0);
  focusAfterScroll(document.getElementById(`${id}-title`) ?? section);
  return true;
}

/** True for clicks that should keep the browser's default (new tab, new window, download). */
export function isModifiedClick(e: MouseEvent): boolean {
  return e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey;
}

/** The film track's active state, from CinematicTour's `evalative:cinema` event (WP-C). */
export function useCinemaActive(): boolean {
  const [active, setActive] = useState(false);
  useEffect(() => {
    const on = (e: Event) => setActive(Boolean((e as CustomEvent<{ active?: boolean }>).detail?.active));
    window.addEventListener("evalative:cinema", on);
    return () => window.removeEventListener("evalative:cinema", on);
  }, []);
  return active;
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
 * respects clip-path, so the area around 01's inset film frame reads as
 * the ivory section rather than the ink film block.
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
    if (!shown(el)) continue; // e.g. 01's ink backdrop before the window opens
    // Backdrops take no pointer events, so the clear part of one is marked by hand (07's opener).
    if (el.hasAttribute("data-clear-photo")) return "media";
    if (el instanceof HTMLImageElement || el instanceof HTMLVideoElement || el instanceof HTMLCanvasElement) return "media";
    const bg = parseColor(getComputedStyle(el).backgroundColor);
    if (bg && bg.alpha >= 0.5) return bg.lum < 0.2 ? "dark" : "light";
  }
  return hits[0]?.closest<HTMLElement>("[data-theme]")?.dataset.theme === "ink" ? "dark" : "light";
}

/** Trailing throttle for the tone sampling while scrolling (elementsFromPoint forces style and layout). */
const SAMPLE_THROTTLE_MS = 120;

/**
 * The tone under the rail, sampled at the rail's x near its top, middle and
 * bottom at most every 120 ms while scrolling, and whenever the active
 * chapter changes (only a change re-renders). When the rail straddles two
 * backgrounds (the cover's edge, 01's inset frame) or sits on a photo,
 * `mixed` puts it on the same 88% ink backing it uses inside the film, so
 * it reads everywhere. Not sampled while the film is active (`cinema`):
 * the backing is forced to ink there anyway, and the scrub needs the frames.
 */
function useThemeUnderRail(railRef: RefObject<HTMLElement>, cinema: boolean, active: ChapterId | null): Under {
  const [under, setUnder] = useState<Under>({ tone: "light", mixed: false });
  const cinemaRef = useRef(cinema);
  cinemaRef.current = cinema;
  const sampleRef = useRef<() => void>(() => undefined);
  useEffect(() => {
    let timer = 0;
    const sample = () => {
      if (cinemaRef.current) return;
      const rail = railRef.current;
      if (!rail || typeof document.elementsFromPoint !== "function") return;
      const r = rail.getBoundingClientRect();
      if (r.height < 1) return;
      const x = Math.max(1, Math.round(r.left + Math.min(r.width, 44) / 2));
      const ys = [r.top + 8, r.top + r.height / 2, r.bottom - 8].map((v) => Math.min(window.innerHeight - 1, Math.max(0, Math.round(v))));
      const samples = ys.map((y) => paintedAt(rail, x, y));
      const mixed = samples.some((t) => t !== samples[0]) || samples[0] === "media";
      const tone: Tone = mixed ? "dark" : (samples[0] as Tone);
      setUnder((prev) => (prev.tone === tone && prev.mixed === mixed ? prev : { tone, mixed }));
    };
    const schedule = () => {
      if (!timer)
        timer = window.setTimeout(() => {
          timer = 0;
          sample();
        }, SAMPLE_THROTTLE_MS);
    };
    sampleRef.current = sample;
    sample();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      if (timer) window.clearTimeout(timer);
      sampleRef.current = () => undefined;
    };
  }, [railRef]);
  // A chapter change or leaving the film: sample at once (no throttle lag on the new background).
  useEffect(() => {
    sampleRef.current();
  }, [active, cinema]);
  return under;
}

/** A modal dialog is open (SampleReportModal makes the page inert; Clerk renders an aria-modal dialog). */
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
  const { active, progress, overFooter } = useActiveChapter();
  const cinema = useCinemaActive();
  const under = useThemeUnderRail(railRef, cinema, active);
  const dialogOpen = useDialogOpen(railRef);

  // Ink backing inside the film, and wherever the rail straddles two backgrounds or sits on a photo.
  const panel = cinema || under.mixed;
  const dark = panel || under.tone === "dark";
  const activeIndex = active ? chapterIndex(active) : -1;
  // In 01 it waits a little longer, until the cover's headline and button have scrolled past it.
  const shown = active !== null && !overFooter && (activeIndex > 0 || progress > 0.02);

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

  const hairline = dark ? C.navyHairline : C.hairlineOnLight;
  const numeralIdle = dark ? C.onDarkMuted : C.inkMuted;
  const numeralActive = dark ? C.onDark : C.ink;

  return (
    <nav
      ref={railRef}
      aria-label="Chapters"
      data-progress-rail=""
      data-tone={dark ? "dark" : "light"}
      className={`photo-tones fixed left-4 top-1/2 z-40 hidden -translate-y-1/2 transition-opacity duration-[280ms] ease-ui print:!hidden min-[1440px]:left-7 xl:block ${dark ? "mk-focus-dark" : ""} ${visibility}`}
      style={{ visibility: dialogOpen ? "hidden" : undefined }}
    >
      {/* Inside the film the rail gets an ink backing so its numerals stay readable over any frame.
          Without JS the tone is never sampled, so the always-visible list sits on solid white
          (inkMuted on white is 6.5:1) over the dark cover and 05's photo. */}
      <div
        data-rail-backing=""
        className="relative py-1 transition-colors duration-hover [html:not(.js)_&]:bg-white [html:not(.js)_&]:px-1"
        style={{ backgroundColor: panel ? "rgba(14,14,14,0.88)" : undefined, borderRadius: 2 }}
      >
        <ol className="relative">
          {CHAPTERS.map((ch, i) => {
            const isActive = i === activeIndex;
            const isDone = activeIndex >= 0 && i < activeIndex;
            const fill = isActive ? progress : isDone ? 1 : 0;
            return (
              <li key={ch.id} className="relative">
                <a
                  href={`#${ch.id}`}
                  aria-current={isActive ? "location" : undefined}
                  onClick={(e) => onClick(e, ch.id)}
                  className="group relative flex h-8 w-11 items-center pl-3 outline-offset-0"
                  style={{ color: isActive ? numeralActive : numeralIdle }}
                >
                  {/* 1px hairline joining the items, and the 2px gold track on top of it. */}
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 left-[3px] top-0 w-px transition-[background-color,opacity] duration-hover"
                    style={{ backgroundColor: hairline, opacity: panel ? 0.6 : 1 }}
                  />
                  <span
                    aria-hidden="true"
                    data-rail-track=""
                    className="absolute bottom-1 left-[2.5px] top-1 w-[2px] origin-top"
                    style={{ backgroundColor: C.gold, transform: `scaleY(${fill})` }}
                  />
                  <span
                    data-rail-numeral=""
                    className="relative"
                    style={{
                      fontFamily: F.mono,
                      fontSize: "12px",
                      lineHeight: 1,
                      fontVariantNumeric: "tabular-nums",
                      fontWeight: isActive ? 600 : 500,
                      letterSpacing: "0.02em",
                    }}
                  >
                    {chapterNumber(ch.id)}
                  </span>
                  <span className="sr-only">{"\u00A0"}</span>
                  <RailName id={ch.id} name={ch.name} active={isActive} dark={dark} solidChip={panel} />
                </a>
              </li>
            );
          })}
        </ol>
      </div>
    </nav>
  );
}

/**
 * The chapter name beside a numeral. Always in the accessibility tree (it
 * is part of the link's name); shown visually as:
 * - from 1440px, for the active item: plain uppercase label, wrapping in
 *   the gutter left of the 1200px container;
 * - a chip on hover/focus (any width). No automatic flag-out on a chapter
 *   change: at 1280–1439px the content column starts about 88px from the
 *   left, so any chip would land on chapter text; the header nav marks the
 *   section there.
 * Opacity + x -6 -> 0 over 320ms (quint-like ease-ui); instant under
 * reduced motion (globals.css reduce rule).
 */
function RailName({
  id,
  name,
  active,
  dark,
  solidChip,
}: {
  id: ChapterId;
  name: string;
  active: boolean;
  dark: boolean;
  /** Keep the chip background for the always-on label (over the film). */
  solidChip: boolean;
}) {
  const chipBg = dark ? (solidChip ? "rgba(14,14,14,0.88)" : C.navy) : C.white;
  const chipBorder = dark ? C.navyHairline : C.hairlineOnLight;
  const text = dark ? C.onDark : C.ink;
  const visible = "opacity-0 -translate-x-1.5";
  // From 1440px the active name is always visible as a plain label.
  const wide = !active
    ? ""
    : solidChip
      ? "min-[1440px]:opacity-100 min-[1440px]:translate-x-0 min-[1440px]:whitespace-normal min-[1440px]:max-w-[max(112px,calc(50vw-604px))]"
      : "min-[1440px]:opacity-100 min-[1440px]:translate-x-0 min-[1440px]:!border-transparent min-[1440px]:!bg-transparent min-[1440px]:whitespace-normal min-[1440px]:px-0 min-[1440px]:max-w-[max(96px,calc(50vw-620px))]";
  return (
    <span
      data-rail-label={id}
      className={`pointer-events-none absolute left-8 top-1/2 w-max -translate-y-1/2 whitespace-nowrap border px-2 py-1 transition-[opacity,transform] duration-ui ease-ui group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100 ${visible} ${wide}`}
      style={{
        fontFamily: F.mono,
        fontSize: "12px",
        fontWeight: 500,
        lineHeight: 1.3,
        letterSpacing: "0.08em",
        textTransform: "uppercase",
        color: text,
        backgroundColor: chipBg,
        borderColor: chipBorder,
        borderRadius: 2,
        textWrap: "balance",
      }}
    >
      {name}
    </span>
  );
}

/** Exposed for tests and the header: the chapter id for an in-page hash ("#tours" or "/#tours"). */
export function chapterIdFromHref(href: string): ChapterId | null {
  const hash = href.slice(href.indexOf("#") + 1);
  return href.includes("#") && isChapterId(hash) ? hash : null;
}
