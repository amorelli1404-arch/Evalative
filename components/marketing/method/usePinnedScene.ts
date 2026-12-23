"use client";

import { useCallback, useEffect, useState, type RefObject } from "react";
import { flyTo } from "../light/scroll";
import { useMotionOK } from "../motion/useMotionOK";

/**
 * components/marketing/method/usePinnedScene.ts
 *
 * The part of chapter 04 that stands still while its three steps change.
 * CSS does the standing still (method.css, position: sticky, only with
 * html.motion-ok and only in a window with room for it). This measures whether
 * the words fit that window, and says which step it is: from the scroll position itself, read when the page scrolls. The
 * wheel is never touched.
 *
 * It writes three measures for the CSS:
 *   --p        0 to 1 through the scene: the gold part of the line
 *   --fold     per step: how far it moves up over the closed texts above it
 *   --list-h, --sheet-h   the tallest state of the list and of the sheet, so
 *              that neither changes its size with the step
 */

/** The same condition as in method.css. */
const ROOM = "(min-width: 1024px) and (min-height: 720px), (min-width: 1180px) and (min-height: 640px)";
/** Where in the scene the second and the third step begin, and where a click on each step goes. */
const BEGINS = [0, 0.33, 0.67];
const RESTS = [0.12, 0.5, 0.88];

/** Whether the intro, the steps and the tallest sheet fit one window. Large browser text may not. */
function fits(scene: HTMLElement): boolean {
  const stage = scene.querySelector<HTMLElement>(".method-stage")!;
  const intro = scene.querySelector<HTMLElement>(".method-intro")!;
  const steps = Array.from(scene.querySelectorAll<HTMLElement>(".method-steps > li"));
  const texts = steps.map((el) => el.querySelector<HTMLElement>(".method-step__text")!.offsetHeight);
  const list = steps.reduce((sum, el) => sum + el.offsetHeight, 0) - texts.reduce((sum, h) => sum + h, 0) + Math.max(...texts);
  const was = scene.style.getPropertyValue("--sheet-h");
  scene.style.setProperty("--sheet-h", "0px");
  const sheet = Math.max(...Array.from(scene.querySelectorAll<HTMLElement>(".method-sheet"), (el) => el.offsetHeight));
  if (was) scene.style.setProperty("--sheet-h", was);
  else scene.style.removeProperty("--sheet-h");
  return intro.offsetHeight + list + 12 <= stage.clientHeight && sheet <= stage.clientHeight - 32;
}

export function usePinned(scene: RefObject<HTMLElement>): boolean {
  const motion = useMotionOK();
  const [room, setRoom] = useState(false);
  const [tight, setTight] = useState(false);
  useEffect(() => {
    const query = window.matchMedia(ROOM);
    const read = () => setRoom(query.matches);
    read();
    query.addEventListener("change", read);
    return () => query.removeEventListener("change", read);
  }, []);

  useEffect(() => {
    const inner = scene.current;
    if (!motion || !room || !inner) return;
    const html = document.documentElement;
    const measure = () => {
      html.removeAttribute("data-method-tight"); // measured as the scene, whichever of the two is on the page
      const small = !fits(inner);
      html.toggleAttribute("data-method-tight", small);
      setTight(small);
    };
    const watch = new ResizeObserver(measure); // the window, and the size of the browser's text
    watch.observe(inner.querySelector(".method-intro")!);
    inner.querySelectorAll(".method-step").forEach((el) => watch.observe(el));
    window.addEventListener("resize", measure, { passive: true });
    return () => {
      watch.disconnect();
      window.removeEventListener("resize", measure);
      html.removeAttribute("data-method-tight");
    };
  }, [scene, motion, room]);

  return motion && room && !tight;
}

export function useSceneStep(track: RefObject<HTMLElement>, scene: RefObject<HTMLElement>, pinned: boolean) {
  const [at, setAt] = useState(0);

  useEffect(() => {
    const outer = track.current;
    const inner = scene.current;
    if (!pinned || !outer || !inner) return;
    let frame = 0;
    const read = () => {
      frame = 0;
      const { top, height } = outer.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, -top / (height - inner.offsetHeight)));
      inner.style.setProperty("--p", p.toFixed(4));
      setAt(p < BEGINS[1] ? 0 : p < BEGINS[2] ? 1 : 2);
    };
    const queue = () => {
      if (!frame) frame = window.requestAnimationFrame(read);
    };
    read();
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue, { passive: true });
    return () => {
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
      window.cancelAnimationFrame(frame);
    };
  }, [track, scene, pinned]);

  const goTo = useCallback(
    (step: number) => {
      const outer = track.current;
      const inner = scene.current;
      if (!outer || !inner) return;
      const { top, height } = outer.getBoundingClientRect();
      void flyTo(top + window.scrollY + (height - inner.offsetHeight) * RESTS[step]);
    },
    [track, scene],
  );

  return { at, goTo };
}

/** Only the current step shows its text: the steps below a closed text move up over it. */
export function useFold(scene: RefObject<HTMLElement>, at: number, pinned: boolean) {
  const [texts, setTexts] = useState<number[]>([]);

  useEffect(() => {
    const root = scene.current;
    const list = root?.querySelector("ol");
    if (!pinned || !root || !list) return;
    const measure = () => {
      root.style.setProperty("--sheet-h", "0px");
      const sheets = Array.from(root.querySelectorAll<HTMLElement>(".method-sheet")).map((el) => el.offsetHeight);
      root.style.setProperty("--sheet-h", `${Math.max(...sheets)}px`);
      const steps = Array.from(list.children) as HTMLElement[];
      const heights = steps.map((el) => el.querySelector<HTMLElement>(".method-step__text")!.offsetHeight);
      const closed = steps.reduce((sum, el) => sum + el.offsetHeight, 0) - heights.reduce((sum, h) => sum + h, 0);
      root.style.setProperty("--list-h", `${closed + Math.max(...heights)}px`);
      setTexts((was) => (was.join() === heights.join() ? was : heights));
    };
    const watch = new ResizeObserver(measure);
    Array.from(list.children).forEach((el) => watch.observe(el));
    return () => watch.disconnect();
  }, [scene, pinned]);

  return texts.map((_, step) => -texts.slice(0, step).reduce((sum, h, i) => sum + (i === at ? 0 : h), 0));
}
