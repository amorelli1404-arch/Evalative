"use client";

// components/marketing/site-header/headerHooks.ts
//
// What the header knows about the page under it (Header.tsx).

import { useEffect, useState } from "react";
import type { ChapterHour } from "../chapters/chapters";
import { onScrollFrame, track } from "../light/clock";
import { calm } from "../light/hand";

const COVER_EDGE = 24; // px scrolled before the bar is there
const DIRECTION_STEP = 6; // px before a scroll counts as up or down

/** True once the page has left its very top. */
export function useScrolled(on: boolean): boolean {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    if (!on) return;
    let was: boolean | null = null;
    return onScrollFrame(({ y }) => {
      const next = y > COVER_EDGE;
      if (next !== was) return () => setScrolled((was = next));
    });
  }, [on]);
  return scrolled;
}

/**
 * Whether the visitor is scrolling down. Known everywhere: one jump to the end
 * (End key, scrollbar) is a single step. The second value sets it by hand.
 */
export function useGoingDown(on: boolean): [boolean, (down: boolean) => void] {
  const [goingDown, setGoingDown] = useState(false);
  useEffect(() => {
    if (!on) return;
    let last = 0; // a page that opens further down (a reload at the end) counts as gone there
    return onScrollFrame(({ y }) => {
      if (Math.abs(y - last) < DIRECTION_STEP) return;
      const down = y > last;
      last = y;
      return () => setGoingDown(down);
    });
  }, [on]);
  return [goingDown, setGoingDown];
}

/** The hour of what is passing under the bar: "dawn" (light) on the cover's sky, "late" (dark) over its foot and at night. */
export function useHourUnderBar(on: boolean, first: ChapterHour): ChapterHour {
  const [hour, setHour] = useState(first);
  useEffect(() => {
    if (!on || !("IntersectionObserver" in window)) return;
    const places = Array.from(document.querySelectorAll<HTMLElement>(".evening [data-hour]"));
    const under = new Set<Element>();
    const read = (entries: IntersectionObserverEntry[]) => {
      entries.forEach((e) => (e.isIntersecting ? under.add(e.target) : under.delete(e.target)));
      const at = places.filter((el) => under.has(el)).pop();
      setHour(!at ? first : ((at.dataset.hour as ChapterHour | undefined) ?? "late"));
    };
    const strip = { rootMargin: "-5% 0px -94% 0px" }; // one thin strip at the height of the bar
    let watch: IntersectionObserver;
    try {
      watch = new IntersectionObserver(read, { ...strip, root: document }); // inside another page's frame the margin counts only with a root
    } catch {
      watch = new IntersectionObserver(read, strip); // Safari before 14 takes no document there
    }
    places.forEach((el) => watch.observe(el));
    return () => watch.disconnect();
  }, [on, first]);
  return hour;
}

/** True while a main button of the page is on the screen. The cover's own has useCoverButtonGone: it can be covered. */
export function useMainButtonInView(): boolean {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    if (!("IntersectionObserver" in window)) return;
    const seen = new Set<Element>();
    const watch = new IntersectionObserver((entries) => {
      entries.forEach((e) => (e.isIntersecting ? seen.add(e.target) : seen.delete(e.target)));
      setInView(seen.size > 0);
    });
    document.querySelectorAll(".evening .mk-btn--main:not(.cover-button)").forEach((el) => watch.observe(el));
    return () => watch.disconnect();
  }, []);
  return inView;
}

/** Stays true a little longer than `on`: what leaves the screen has the time to do so. */
export function useLinger(on: boolean, ms: number): boolean {
  const [there, setThere] = useState(on);
  useEffect(() => {
    if (on) return setThere(true);
    const timer = window.setTimeout(() => setThere(false), calm() ? 0 : ms);
    return () => window.clearTimeout(timer);
  }, [on, ms]);
  return on || there;
}

/** True once the cover's own button is off the screen (and everywhere there is none). */
export function useCoverButtonGone(on: boolean): boolean {
  const [gone, setGone] = useState(!on);
  useEffect(() => {
    const button = on ? document.querySelector<HTMLElement>("#top .cover-button") : null;
    const cover = button?.closest<HTMLElement>(".cover");
    const act = button?.closest(".cover-act");
    const chapter = act?.nextElementSibling;
    if (!button || !cover || !act || !chapter) {
      setGone(true);
      return;
    }
    const [first, second] = [track(act), track(chapter)];
    let foot = 0; // of the button, in the cover
    let rest = 0; // how far the cover scrolls before it stays
    let was: boolean | null = null;
    const stop = onScrollFrame(({ y }, measured) => {
      if (measured) {
        foot = button.offsetHeight;
        for (let el: HTMLElement | null = button; el && el !== cover; el = el.offsetParent as HTMLElement | null) foot += el.offsetTop;
        const { position, top } = getComputedStyle(cover);
        rest = position === "sticky" ? Math.max(0, -parseFloat(top) || 0) : Infinity;
      }
      // The cover stays in its place while the first chapter slides over it: gone means covered, too.
      const at = first.box.top + foot - Math.min(y, rest);
      const next = at < 72 || second.box.top - y < at;
      if (next !== was) return () => setGone((was = next));
    });
    return () => {
      stop();
      first.release();
      second.release();
    };
  }, [on]);
  return gone;
}
