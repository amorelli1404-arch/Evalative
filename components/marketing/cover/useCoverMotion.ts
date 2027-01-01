"use client";

// components/marketing/cover/useCoverMotion.ts
//
// What the cover does as one scrolls. It stays where it is while the first
// chapter slides over it (cover.css, .cover-act), and meanwhile
//   - the city stays behind a little,
//   - the name gets smaller and travels to the logo's place in the menu,
//     where the logo takes over (<html data-name="menu">); below 1024px it
//     fades before it reaches the menu, and the logo comes there,
//   - a dark layer settles over the whole cover.
// With a mouse the layers also stand a little apart (the city, the name).
//
// Transforms and opacity only. None of it runs with reduced motion or without
// JS: then the cover is an ordinary first screen and the logo is always there.

import { useEffect, useState, type RefObject } from "react";
import { remeasure, scroll } from "../light/clock";
import { calm, finePointer, onHand } from "../light/hand";
import { gsap, motionAllowed, ScrollTrigger, useGSAP, useMotionPattern } from "../motion/gsap";

/** The share of the way at which the name has become the logo. */
const ARRIVED = 0.52;
/** Where the menu ends, with some air. */
const MENU_FOOT = 88;
const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);
const WIDE = "(min-width: 1024px) and (min-aspect-ratio: 11/10)";

export function useCoverMotion(rootRef: RefObject<HTMLDivElement | null>) {
  // Whether the name travels to the logo or fades follows the window: when that changes, the motion is built again.
  const [turns, setTurns] = useState(0);
  useEffect(() => {
    const query = window.matchMedia(WIDE);
    const turned = () => setTurns((n) => n + 1);
    query.addEventListener("change", turned);
    return () => query.removeEventListener("change", turned);
  }, []);

  useMotionPattern(rootRef, () => {
    const act = rootRef.current;
    const cover = act?.querySelector<HTMLElement>(".cover");
    const box = act?.querySelector<HTMLElement>(".cover-box");
    const word = act?.querySelector<HTMLElement>(".cover-word");
    const logo = document.querySelector<HTMLElement>(".header-logo [data-wordmark='word']");
    if (!act || !cover || !box || !word) return;
    const root = document.documentElement;
    const layer = (name: string) => act.querySelector<HTMLElement>(`.cover-${name}`);

    // How far the cover scrolls before it stays: what does not fit on the screen.
    const rest = () => Math.max(0, cover.offsetHeight - window.innerHeight);
    const setRest = () => {
      act.style.setProperty("--rest", `${-rest()}px`);
      remeasure();
    };
    setRest();
    act.dataset.stays = ""; // for the tests: --rest is known
    let tall = cover.offsetHeight;
    let wide = window.innerWidth;
    // It also calls once at the start, when nothing has changed.
    const size = new ResizeObserver(() => {
      if (cover.offsetHeight === tall) return;
      tall = cover.offsetHeight;
      setRest();
      ScrollTrigger.refresh(true);
    });
    size.observe(cover);

    const travels = window.matchMedia(WIDE).matches && Boolean(logo);
    const hold = () => parseFloat(getComputedStyle(act, "::after").height) - window.innerHeight || 0;
    const total = () => rest() + hold() + window.innerHeight;
    // Measured with everything else, not while one scrolls.
    let stays = 0;
    let whole = 1;
    let from = { left: 0, top: 0, width: 1 };
    let to = { left: 0, top: 0, width: 1 };
    const measure = () => {
      stays = rest();
      whole = total();
      from = { left: word.offsetLeft + box.offsetLeft, top: word.offsetTop + box.offsetTop, width: word.offsetWidth };
      const r = logo?.getBoundingClientRect();
      if (r?.width) to = { left: r.left, top: r.top, width: r.width };
    };
    /** What is left of the name where it does not travel: gone before it scrolls into the menu, or before the chapter lies over it. */
    const left = (progress: number) => {
      const scrolled = Math.min(progress * whole, stays);
      // In a low window the name begins right under the menu: whole at first all the same.
      const room = Math.max(from.top - MENU_FOOT, 60);
      return Math.min(clamp01((room - scrolled) / Math.min(room, 100)), 1 - clamp01((progress - 0.12) / 0.4));
    };
    let shown = -1;
    /** Smaller first, then up into the menu: on its way the name never crosses the links there. */
    const place = (progress: number) => {
      if (!travels) {
        const next = Math.round(left(progress) * 1000) / 1000;
        if (next !== shown) word.style.opacity = String((shown = next));
        return;
      }
      const small = easeInOut(clamp01(progress / (ARRIVED - 0.08)));
      const up = easeInOut(clamp01((progress - 0.28) / (ARRIVED - 0.28)));
      const mix = (a: number, b: number, t: number) => a + (b - a) * t;
      const scrolled = Math.min(progress * whole, stays);
      const x = mix(from.left, to.left, up) - from.left;
      const y = mix(from.top, to.top, up) - from.top + scrolled;
      gsap.set(word, { x, y, scale: mix(1, to.width / from.width, small), transformOrigin: "0 0", force3D: true });
    };

    const tl = gsap.timeline({
      defaults: { ease: "none", duration: 1 },
      scrollTrigger: {
        trigger: act,
        start: "top top",
        end: () => `+=${total()}`,
        scrub: true,
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          name(self.progress);
          place(self.progress);
        },
        onRefreshInit: () => {
          // On phones the height alone changes with the address bar: a cover that stands still would jump by it.
          if (ScrollTrigger.isTouch === 1 && window.innerWidth === wide) return;
          wide = window.innerWidth;
          setRest();
        },
        onRefresh: (self) => {
          measure();
          name(self.progress);
          place(self.progress);
        },
      },
    });
    const name = (progress: number) => {
      const arrived = travels ? progress >= ARRIVED - 0.02 : progress > 0 && left(progress) < 0.02;
      const next = arrived ? "menu" : "cover";
      if (root.dataset.name !== next) root.dataset.name = next;
    };
    measure();
    name(0);

    tl.fromTo(layer("city"), { yPercent: 0 }, { yPercent: 4 }, 0);
    tl.fromTo(layer("corners"), { opacity: 1 }, { opacity: 0, duration: 0.16 }, 0.04);
    tl.fromTo(layer("shade"), { opacity: 0 }, { opacity: 0.55, duration: 0.7, ease: "power1.in" }, 0.3);
    if (travels) {
      tl.fromTo(word, { opacity: 1 }, { opacity: 0, duration: 0.04 }, ARRIVED - 0.02);
    }

    return () => {
      size.disconnect();
      act.style.removeProperty("--rest");
      delete act.dataset.stays;
      delete root.dataset.name;
      // place() sets it outside the timeline, so nothing else takes it back: a name on its way would stay small.
      gsap.set(word, { clearProps: "transform,transformOrigin,opacity" });
    };
  }, [turns]);

  // After the failsafe only the script in Hero.tsx has measured the cover, once, and a script that React creates
  // never runs. Without that measure, or once the window has another width, the cover is an ordinary first screen.
  // (A layout effect: before Next scrolls to a place on the page.)
  useGSAP(() => {
    if (motionAllowed()) return;
    const page = document.documentElement;
    const drop = () => page.classList.remove("cover-stays");
    if (!page.style.getPropertyValue("--cover-rest")) return drop();
    const wide = window.innerWidth;
    const turned = () => {
      if (window.innerWidth !== wide) drop();
    };
    window.addEventListener("resize", turned);
    return () => {
      window.removeEventListener("resize", turned);
      drop(); // the next cover comes by a link
    };
  }, []);

  useEffect(() => {
    const act = rootRef.current;
    if (!act || !document.documentElement.classList.contains("cover-stays")) return;
    // With the keyboard one can come back to a control the chapter already lies over (in a low
    // window: one that has gone up behind the menu), or reach
    // the status line while it is still below the window (browsers don't scroll to it: it is sticky).
    const next = act.nextElementSibling;
    const onFocus = (e: FocusEvent) => {
      const control = e.target as HTMLElement;
      // A press with the mouse or a finger gives the focus too: the page must not move away under it.
      if (!control.matches(":focus-visible")) return;
      const foot = () => control.getBoundingClientRect().bottom + 8;
      const to = (top: number) => window.scrollTo({ top, behavior: "instant" as ScrollBehavior });
      const behindMenu = control.getBoundingClientRect().top < MENU_FOOT;
      if (behindMenu || (next && next.getBoundingClientRect().top < foot())) to(0);
      if (foot() > window.innerHeight) to(window.scrollY + foot() - window.innerHeight);
    };
    act.addEventListener("focusin", onFocus);
    return () => act.removeEventListener("focusin", onFocus);
  }, [rootRef]);

  // The layers stand apart. The `translate` property: scrolling keeps `transform` for itself.
  useEffect(() => {
    const act = rootRef.current;
    if (!act || calm() || !finePointer()) return;
    const parts = ([["word", -6], ["city", 9]] as const).map(([name, by]) => [act.querySelector<HTMLElement>(`.cover-${name}`), by] as const);
    let x = 0;
    let y = 0;
    const off = onHand((hand) => {
      if (scroll.vh && scroll.y > scroll.vh * 1.4) return false;
      const goalX = hand.on > 0.5 ? (hand.toX / window.innerWidth) * 2 - 1 : 0;
      const goalY = hand.on > 0.5 ? (hand.toY / window.innerHeight) * 2 - 1 : 0;
      const follow = 1 - Math.exp(-hand.dt * 3.2);
      x += (goalX - x) * follow;
      y += (goalY - y) * follow;
      parts.forEach(([el, by]) => {
        if (el) el.style.translate = `${(-x * by).toFixed(2)}px ${(-y * by * 0.45).toFixed(2)}px`;
      });
      return Math.abs(goalX - x) + Math.abs(goalY - y) > 0.002;
    });
    return () => {
      off();
      parts.forEach(([el]) => el && (el.style.translate = ""));
    };
  }, [rootRef]);
}
