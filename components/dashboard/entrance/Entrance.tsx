"use client";

/**
 * components/dashboard/entrance/Entrance.tsx
 *
 * The way in: strands of light build a house, the door opens, and the real
 * dashboard rises out of the light at the end of the hall. Scrolling plays
 * it forward and back; a button plays it by itself; "Skip" is always there.
 * Once per visit (lib/entrance/gate.ts), and not at all with reduced motion,
 * without WebGL2 or on a computer too slow to draw it. The dashboard is mounted
 * and loading underneath from the start, so nobody waits for this.
 */

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { ENTRANCE_SEEN_KEY, shouldPlayEntrance } from "../../../lib/entrance/gate";
import { DASHBOARD, GROW_IN, STORY_LENGTH, TEXT, type TextMoment } from "../../../lib/entrance/story";
import { prefersReducedMotion } from "../../../lib/motion";
import { COLORS } from "../theme";
import { useProfile } from "../workspace/ProfileProvider";
import { createEntranceScene, type EntranceScene } from "./engine";
import styles from "./entrance.module.css";

/** Screens of scrolling from the first strand to the dashboard. */
const TRACK_SCREENS = 5;
/** The drawing trails the scroll by about this much, so a mouse wheel's steps come out as one glide. */
const FOLLOW_MS = 150;
const PLAY_MS = 9000;
const LEAVE_MS = 260;
/** Close enough to the end to count as arrived. */
const ARRIVED = STORY_LENGTH - 0.03;
/** What is left of a flick of the wheel should not run on into the dashboard. */
const SETTLE_SCROLL_MS = 400;
const MAX_FRAME_MS = 100;
const PERSPECTIVE_PX = 1500;

type Phase = "off" | "playing" | "leaving";

function hasSeenEntrance(): boolean {
  try {
    return window.sessionStorage.getItem(ENTRANCE_SEEN_KEY) !== null;
  } catch {
    // Without storage it could not be remembered, and would play on every load.
    return true;
  }
}

function rememberEntrance() {
  try {
    window.sessionStorage.setItem(ENTRANCE_SEEN_KEY, "1");
  } catch {
    // It may play once more; nothing else depends on this.
  }
}

/** Unlocks the page a moment after the entrance. Kept here so one that opens in that moment does not mistake the lock for the page's own style. */
let pendingUnlock: { timer: number; unlock: () => void } | null = null;

function unlockNow() {
  if (!pendingUnlock) return;
  window.clearTimeout(pendingUnlock.timer);
  pendingUnlock.unlock();
  pendingUnlock = null;
}

const BAR_WIDTH = "--entrance-bar-width";
const keepBarRoom = () => { document.documentElement.style.scrollbarGutter = "stable"; };

function lockPage(): () => void {
  unlockNow();
  const { style } = document.documentElement;
  const before = { overflow: style.overflow, scrollbarGutter: style.scrollbarGutter, backgroundColor: style.backgroundColor };
  Object.assign(style, { overflow: "hidden", scrollbarGutter: "stable", backgroundColor: COLORS.canvas });
  // The picture runs to the edge of the window; the dashboard leaves its scroll bar's room, so nothing shifts when that returns.
  const barWidth = window.innerWidth - document.documentElement.clientWidth;
  style.scrollbarGutter = before.scrollbarGutter;
  style.setProperty(BAR_WIDTH, `${barWidth}px`);
  return () => {
    keepBarRoom();
    pendingUnlock = { timer: window.setTimeout(unlockNow, SETTLE_SCROLL_MS), unlock: () => { Object.assign(style, before); style.removeProperty(BAR_WIDTH); } };
  };
}

function canPlay(): boolean {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return shouldPlayEntrance({ search: window.location.search, hash: window.location.hash, hasSeen: hasSeenEntrance(), prefersReducedMotion: prefersReducedMotion(), savesData: connection?.saveData === true });
}

/** Tab goes round the entrance's own buttons; the page behind it is out of sight. */
function keepFocus(event: KeyboardEvent, scroller: HTMLElement) {
  const buttons = Array.from(scroller.querySelectorAll<HTMLElement>("button")).filter((button) => getComputedStyle(button).visibility === "visible");
  if (buttons.length === 0) return;
  const current = buttons.findIndex((button) => button === document.activeElement);
  const next = event.shiftKey ? (current <= 0 ? buttons.length - 1 : current - 1) : (current + 1) % buttons.length;
  event.preventDefault();
  buttons[next].focus({ preventScroll: true });
}

const smooth = (t: number) => t * t * (3 - 2 * t);

function placeText(element: HTMLElement | null, moment: TextMoment, at: number) {
  if (!element) return;
  const opacity = moment.opacity(at);
  element.style.opacity = opacity.toFixed(3);
  element.style.visibility = opacity < 0.01 ? "hidden" : "visible";
  element.style.transform = `translateY(${moment.shiftVh(at).toFixed(2)}vh)`;
}

function placeDashboard(element: HTMLElement | null, at: number) {
  if (!element) return;
  const opacity = DASHBOARD.opacity(at);
  element.style.opacity = opacity.toFixed(3);
  element.style.visibility = opacity < 0.01 ? "hidden" : "visible";
  element.style.transform = `perspective(${PERSPECTIVE_PX}px) translateY(${DASHBOARD.dropVh(at).toFixed(2)}vh) rotateX(${DASHBOARD.tiltDeg(at).toFixed(2)}deg)`;
}

export default function Entrance({ children }: { children: ReactNode }) {
  const { name, isReady } = useProfile();
  const [phase, setPhase] = useState<Phase>("off");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const welcomeRef = useRef<HTMLDivElement>(null);
  const figuresRef = useRef<HTMLDivElement>(null);
  const doorRef = useRef<HTMLDivElement>(null);
  /** When the button set it going by itself, and from where. */
  const autoplay = useRef<{ startedAt: number; from: number } | null>(null);
  const isOn = phase !== "off";

  // Decided before the first paint, so the dashboard never flashes up ahead of its entrance.
  useLayoutEffect(() => { if (canPlay()) setPhase("playing"); }, []);

  const finish = useCallback(() => {
    rememberEntrance();
    setPhase("off");
  }, []);
  const skip = useCallback(() => {
    rememberEntrance();
    setPhase("leaving");
  }, []);

  // The page underneath holds still, and is out of reach until it has arrived.
  useLayoutEffect(() => {
    if (!isOn) return undefined;
    const frame = frameRef.current;
    const unlock = lockPage();
    window.scrollTo(0, 0);
    frame?.setAttribute("inert", "");
    scrollerRef.current?.focus({ preventScroll: true });
    return () => {
      frame?.removeAttribute("inert");
      // Tab carries on from the top of the dashboard.
      frame?.focus({ preventScroll: true });
      window.scrollTo(0, 0);
      unlock();
    };
  }, [isOn]);

  useEffect(() => {
    if (phase !== "leaving") return undefined;
    keepBarRoom();
    const timer = window.setTimeout(finish, LEAVE_MS);
    return () => window.clearTimeout(timer);
  }, [phase, finish]);

  useEffect(() => {
    const [canvas, scroller, frame] = [canvasRef.current, scrollerRef.current, frameRef.current];
    if (phase !== "playing" || !canvas || !scroller) return undefined;
    let scene: EntranceScene | null = null;
    const giveUp = (why: string, error: unknown) => {
      console.error(why, error);
      finish();
    };
    const resize = () => {
      try {
        scene?.resize(window.innerWidth, window.innerHeight);
      } catch (error) {
        giveUp("The entrance could not be redrawn at this size, so the dashboard opens.", error);
      }
    };
    const stopAutoplay = () => { autoplay.current = null; };
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        // The dashboard's search would open out of sight, over a page that then looks frozen.
        event.preventDefault();
        event.stopImmediatePropagation();
      } else if (event.key === "Escape") skip();
      else if (event.key === "Tab") keepFocus(event, scroller);
      else if (["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End"].includes(event.key)) stopAutoplay();
    };
    const onLost = () => finish();
    window.addEventListener("resize", resize);
    window.addEventListener("keydown", onKey, true);
    scroller.addEventListener("wheel", stopAutoplay, { passive: true });
    scroller.addEventListener("touchmove", stopAutoplay, { passive: true });
    canvas.addEventListener("webglcontextlost", onLost);

    let request = 0;
    let previous = performance.now();
    let seconds = 0;
    let at = 0;
    const open = () => {
      try {
        scene = createEntranceScene(canvas);
        scene?.resize(window.innerWidth, window.innerHeight);
      } catch (error) {
        giveUp("The entrance could not be drawn, so the dashboard opens without it.", error);
        return;
      }
      if (!scene) {
        finish();
        return;
      }
      previous = performance.now();
      request = requestAnimationFrame(tick);
    };
    const tick = (now: number) => {
      if (!scene) return;
      const elapsed = Math.max(0, Math.min(MAX_FRAME_MS, now - previous));
      previous = now;
      const range = Math.max(1, scroller.scrollHeight - scroller.clientHeight);
      const playing = autoplay.current;
      if (playing) {
        const progress = Math.min(1, (now - playing.startedAt) / PLAY_MS);
        scroller.scrollTop = range * (playing.from + (1 - playing.from) * smooth(Math.max(0, progress)));
      }
      const asked = Math.min(1, Math.max(0, scroller.scrollTop / range)) * STORY_LENGTH;
      const target = Math.min(asked, scene.reach());
      // Playing by itself, it waits for the house instead of rushing to catch up.
      if (playing && asked > target) autoplay.current = { ...playing, startedAt: playing.startedAt + elapsed };
      at = target + (at - target) * Math.exp(-elapsed / FOLLOW_MS);
      if (at >= ARRIVED) {
        finish();
        return;
      }
      try {
        const drawn = scene.draw({ at, seconds, grown: GROW_IN(seconds) });
        if (drawn === "too slow") {
          skip();
          return;
        }
        // The strands start to grow when they can first be seen.
        if (drawn === "drawn") seconds += elapsed / 1000;
      } catch (error) {
        giveUp("The entrance could not go on, so the dashboard opens.", error);
        return;
      }
      placeText(welcomeRef.current, TEXT.welcome, at);
      placeText(figuresRef.current, TEXT.figures, at);
      placeText(doorRef.current, TEXT.door, at);
      placeDashboard(frameRef.current, at);
      request = requestAnimationFrame(tick);
    };
    // The welcome is on screen first; the drawing starts a frame later.
    request = requestAnimationFrame(() => { request = requestAnimationFrame(open); });
    return () => {
      cancelAnimationFrame(request);
      window.removeEventListener("resize", resize);
      window.removeEventListener("keydown", onKey, true);
      scroller.removeEventListener("wheel", stopAutoplay);
      scroller.removeEventListener("touchmove", stopAutoplay);
      canvas.removeEventListener("webglcontextlost", onLost);
      scene?.dispose();
      // Back to an ordinary box: a transform left behind would hold everything fixed to the screen.
      frame?.removeAttribute("style");
    };
  }, [phase, finish, skip]);

  const play = () => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    autoplay.current = { startedAt: performance.now(), from: scroller.scrollTop / Math.max(1, scroller.scrollHeight - scroller.clientHeight) };
    scroller.focus({ preventScroll: true });
  };

  const fade = { opacity: phase === "leaving" ? 0 : 1, transition: `opacity ${LEAVE_MS}ms ease` };
  return (
    <>
      {isOn && <div className={styles.stage} aria-hidden="true" style={fade}><canvas ref={canvasRef} /></div>}
      <div ref={frameRef} tabIndex={-1} className={phase === "playing" ? `${styles.frame} ${styles.rising}` : styles.frame}>{children}</div>
      {isOn && (
        <div ref={scrollerRef} tabIndex={-1} role="region" aria-label="Welcome" className={styles.scroller} style={fade}>
          <div style={{ height: `${TRACK_SCREENS * 100}vh` }}>
            <div className={styles.words}>
              <button type="button" onClick={skip} className={styles.skip}>Skip to dashboard</button>
              <div ref={welcomeRef} className={styles.moment}>
                <div className={styles.arrive}>
                  <h1>Welcome{isReady && name ? `, ${name}` : ""}</h1>
                  <p>Your clients, their properties and your listings, all under one roof.</p>
                  <div className={styles.actions}>
                    <button type="button" onClick={play} className={styles.enter}>Come inside</button>
                    <span className={styles.hint}>or scroll</span>
                  </div>
                </div>
              </div>
              <div ref={figuresRef} className={`${styles.moment} ${styles.figures}`} style={{ opacity: 0 }}>
                <h2>Every figure has a source.</h2>
                <p>Value, comparables, rent and the local market. Estimates are marked as estimates, and what is not known says so.</p>
              </div>
              <div ref={doorRef} className={`${styles.moment} ${styles.door}`} style={{ opacity: 0 }}>
                <h2>Your dashboard is just inside.</h2>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
