"use client";

// components/marketing/motion/CinematicTour.tsx
//
// Chapter 05's film: "window opens, then fly". A 16:9 window as wide as the
// page's measure shows the poster; as the visitor scrolls it grows to
// full-bleed, then the scroll scrubs our pre-rendered fly-through of a
// COMPUTER-GENERATED concept home with demo prices. One sheet of dark glass
// at the foot says where one is, what one sees and the running "Demo
// furniture total", over a thin gold line for the way flown. The track ends
// on the last frame, dimmed, with the total set large.
//
// Modes (data-mode on .cinema-track):
//   pending  server render and first client render. CSS decides: under
//            html.motion-ok the film layout (poster in the window),
//            otherwise no film. Heights come from CSS, so the common case
//            paints at its final height (no CLS).
//   film     motion OK (reduced motion off, failsafe not fired) and the
//            heavy-media gate passes (no Save-Data, not slow-2g/2g/3g,
//            IntersectionObserver + fetch + createObjectURL). The video is
//            fetched whole as a blob near the viewport, after load + idle.
//   stills   film, but the fetch fails, loadeddata misses 10 s, play() is
//            rejected (iOS Low Power Mode), the first seeked misses 2 s, or
//            video.error fires. Same track and captions; the stage
//            crossfades three stills at the room changes and the total still
//            steps.
//   static   no JS, reduced motion (also when switched on mid-visit), or the
//            gate fails. No film: the slide show of the three rooms
//            (tours/RoomSlides.tsx, otherwise hidden by tours.css) stands in for it.
//
// Honesty: every figure comes from tourData.ts, from the table of the file
// actually shown (landscape 11 / $65,900, portrait 10 / $63,000; stills and
// static use landscape). In film mode the sheet follows the frame the video
// has actually shown (video.currentTime after each seek), so the total never
// shows a piece the film has not tagged yet; while the video is still
// loading it stays at $0 on the poster.
//
// Motion rules: the window's opening and the end recede are scrubbed (the
// only scrubbed layer, with the gold line); text never scrubs. Captions hold
// one place on the sheet and swap one at a time (tourData BEATS), so they
// never cover a price tag burned into the film. iOS/portrait: no clip-path
// animation over the video; an inner frame scales 0.9 -> 1 instead. Never
// ScrollTrigger pin, normalizeScroll, autoplay or sound.
//
// The sheet has no backdrop blur: the video under it changes with every
// scrolled frame, and Safari would blur it anew each time.
//
// Accessibility: the video and the figures on the sheet are aria-hidden;
// their content exists as text (the captions here, the sr-only total sentence
// after the film). The one focusable item in the track is "Skip the 3D
// film" -> what follows it, on the sheet's upper edge for as long as it shows. Nothing in the track takes focus on scroll.
//
// Header: dispatches window "evalative:cinema" { active } on the track's
// ScrollTrigger toggle; Header.tsx hides on scroll down while active.
//
// CSS lives in CINEMA_CSS below (scoped to .cinema-*), so that it is served
// with the HTML. It never uses overflow hidden on an ancestor of the sticky
// stage.

import Image from "next/image";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { gsap, motionAllowed, ScrollTrigger, useGSAP } from "./gsap";
import { heavyMediaAllowed } from "./useMotionOK";
import { EASE, MOTION_QUERY, SCROLL } from "./tokens";
import { smoothWheel } from "../light/scroll";
import {
  BEATS,
  FILM_END,
  HEVC_TYPE,
  PORTRAIT_QUERY,
  ROOMS,
  STILLS,
  TOTALS,
  TOUR_COPY,
  TOUR_DURATION,
  TOUR_END_GUARD,
  TOUR_MEDIA,
  WINDOW_OPEN_END,
  formatUSD,
  frameAt,
  frameMiddle,
  roomIndexAt,
  stepsReachedAt,
  stillIndexAt,
  tourSummary,
  videoTimeAt,
  type TourCut,
} from "../chapters/tourData";

export type TourMode = "pending" | "film" | "stills" | "static";

export interface TourState {
  mode: TourMode;
  /** The cut whose totals apply: portrait only while the portrait film is the chosen file. */
  cut: TourCut;
}

export interface CinematicTourProps {
  /** Target of "Skip the tour film". */
  endId?: string;
  onStateChange?: (state: TourState) => void;
}

const REDUCE_QUERY = "(prefers-reduced-motion: reduce)";
/** Matches PORTRAIT_QUERY's complement; keep the two in step. The layout, in the CSS and in the scroll driver. */
const DESKTOP_MEDIA = "(min-width: 900px) and (min-aspect-ratio: 401/500)";
const LOAD_TIMEOUT_MS = 10_000;
const FIRST_SEEK_TIMEOUT_MS = 2_000;
const STILL_PUSH = 0.06; // stills mode: active still scales 1 -> 1.06 across its room

function readMotionOK(): boolean {
  return document.documentElement.classList.contains("motion-ok") && !window.matchMedia(REDUCE_QUERY).matches;
}

function onMediaChange(mq: MediaQueryList, cb: () => void): () => void {
  try {
    mq.addEventListener("change", cb);
    return () => mq.removeEventListener("change", cb);
  } catch {
    mq.addListener(cb); // Safari < 14
    return () => mq.removeListener(cb);
  }
}

/** Geometry of the window at p = 0, in px (matches the CSS defaults in CINEMA_CSS). */
function windowGeometry(stageHeight: number, portrait: boolean) {
  const vw = window.innerWidth; // CSS uses 100vw too, so build-time values match the pre-paint state
  const h = stageHeight;
  if (portrait) return { ix: 0.05 * vw, it: 0.05 * h, ib: 0.05 * h, s: 0.9 };
  const gutter = Math.min(72, Math.max(20, 0.042 * vw)); // evening.css --gutter: the window stands on the page's measure
  const fw = Math.min(vw - 2 * gutter, 1296, ((h - 128) * 16) / 9);
  return { ix: (vw - fw) / 2, it: 88, ib: Math.max(0, h - 88 - (fw * 9) / 16), s: 1 };
}

function setOn(el: HTMLElement | null, on: boolean) {
  setFlag(el, "data-on", on);
}

/** Writes a "true"/"false" attribute only when it changes (no style recalc per scroll frame). */
function setFlag(el: Element | null, name: string, on: boolean) {
  if (!el) return;
  const value = on ? "true" : "false";
  if (el.getAttribute(name) !== value) el.setAttribute(name, value);
}

const px = (n: number) => `${n.toFixed(2)}px`;

/** How long the film follows the scroll. The smoothed wheel follows the hand already: two long ones would let the film run on after the page stands still. */
const followTime = () => (smoothWheel() ? SCROLL.scrubWheel : SCROLL.scrubSmooth);

/** "Demo prices, concept home" that only ever breaks after the comma. */
const LABEL = TOUR_COPY.cornerLabel
  .split(", ")
  .map((part) => part.replace(/ /g, "\u00A0"))
  .join(", ");

function riseIn(el: HTMLElement) {
  if (typeof el.animate !== "function") return;
  el.animate([{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 600, easing: EASE.enter.css });
}

export default function CinematicTour({ endId = "tours-end", onStateChange }: CinematicTourProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const filmRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const windowRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const scrimRef = useRef<HTMLDivElement>(null);
  const dimRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const flownRef = useRef<HTMLSpanElement>(null);
  const roomTextRef = useRef<HTMLSpanElement>(null);
  const totalRef = useRef<HTMLSpanElement>(null);
  const stageEndRef = useRef<HTMLDivElement>(null);
  const cueRef = useRef<HTMLParagraphElement>(null);
  const stillRefs = useRef<(HTMLDivElement | null)[]>([]);

  // Shared between the loader (effect) and the seek driver (GSAP build).
  const readyRef = useRef(false);
  const targetRef = useRef(0);
  const seekRef = useRef<(() => void) | null>(null);

  // Gate, decided once per mount; the file follows the window's shape. Motion
  // stays live: turning reduced motion on mid-visit drops to static.
  const [gate, setGate] = useState<{ heavy: boolean; cut: TourCut } | null>(null);
  const [motionOK, setMotionOK] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const update = () => setMotionOK(readMotionOK());
    update();
    setGate({
      heavy: heavyMediaAllowed(),
      cut: window.matchMedia(PORTRAIT_QUERY).matches ? "portrait" : "landscape",
    });
    const offMedia = onMediaChange(window.matchMedia(REDUCE_QUERY), update);
    // A tablet is turned: the other film, or the picture would be cut to a strip without its price tags.
    const portrait = window.matchMedia(PORTRAIT_QUERY);
    const offTurn = onMediaChange(portrait, () => setGate((was) => was && { ...was, cut: portrait.matches ? "portrait" : "landscape" }));
    const mo = new MutationObserver(update);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => {
      offMedia();
      offTurn();
      mo.disconnect();
    };
  }, []);

  const mode: TourMode = !gate ? "pending" : !motionOK || !gate.heavy ? "static" : failed ? "stills" : "film";
  const cut: TourCut = mode === "film" && gate ? gate.cut : "landscape";
  const summary = tourSummary(cut);

  useEffect(() => {
    onStateChange?.({ mode, cut });
  }, [mode, cut, onStateChange]);

  // Re-measure every ScrollTrigger below. Without the film the page is several
  // screens shorter: at once, or the chapters below would come in too late.
  // Film and stills are as long as the pending page (and the film's own
  // triggers measure themselves), so there it waits until nobody is scrolling.
  useEffect(() => {
    if (mode === "pending") return;
    if (mode !== "static") {
      ScrollTrigger.refresh(true);
      return;
    }
    const id = window.requestAnimationFrame(() => ScrollTrigger.refresh());
    return () => window.cancelAnimationFrame(id);
  }, [mode]);

  /* ---------------- Loader (film mode) ---------------- */
  useEffect(() => {
    if (mode !== "film" || !gate) return;
    const video = videoRef.current;
    const film = filmRef.current;
    if (!video || !film) return;

    let cancelled = false;
    let started = false;
    let near = false;
    let loaded = document.readyState === "complete";
    let objectUrl: string | null = null;
    let idleId: number | null = null;
    const timers: number[] = [];
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;

    const fail = () => {
      if (!cancelled) setFailed(true);
    };
    const onError = () => fail();
    video.addEventListener("error", onError);

    const waitFor = (type: "loadeddata" | "seeked", ms: number) =>
      new Promise<void>((resolve, reject) => {
        const done = (ok: boolean) => {
          window.clearTimeout(timer);
          video.removeEventListener(type, onOk);
          video.removeEventListener("error", onBad);
          if (ok) resolve();
          else reject(new Error(`${type} did not arrive`));
        };
        const onOk = () => done(true);
        const onBad = () => done(false);
        const timer = window.setTimeout(() => done(false), Math.max(0, ms));
        video.addEventListener(type, onOk, { once: true });
        video.addEventListener("error", onBad, { once: true });
      });

    const load = async () => {
      if (cancelled) return;
      const deadline = Date.now() + LOAD_TIMEOUT_MS;
      const media = TOUR_MEDIA[gate.cut];
      const src = video.canPlayType(HEVC_TYPE) ? media.hevc : media.h264;
      const abortTimer = window.setTimeout(() => controller?.abort(), LOAD_TIMEOUT_MS);
      timers.push(abortTimer);
      try {
        const res = await fetch(src, { signal: controller?.signal });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const blob = await res.blob();
        window.clearTimeout(abortTimer);
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        video.muted = true;
        video.defaultMuted = true;
        video.setAttribute("muted", "");
        video.preload = "auto"; // the whole file is here already; with "none" a browser may wait for play(), and we wait for loadeddata
        video.src = objectUrl;
        video.load();
        await waitFor("loadeddata", deadline - Date.now());
        if (cancelled) return;
        // Prime the decoder: some iOS versions show no frame when seeking a never-played video.
        try {
          const playing = video.play();
          if (playing) await playing;
        } catch {
          fail(); // iOS Low Power Mode rejects play()
          return;
        }
        video.pause();
        const firstSeek = waitFor("seeked", FIRST_SEEK_TIMEOUT_MS);
        video.currentTime = 0.001;
        await firstSeek;
        if (cancelled) return;
        readyRef.current = true;
        video.dataset.ready = "true"; // CSS crossfades the video in over 0.4 s
        seekRef.current?.();
      } catch {
        fail();
      }
    };

    const begin = () => {
      if (started || cancelled || !near || !loaded) return;
      started = true;
      const w = window as Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number };
      if (typeof w.requestIdleCallback === "function") idleId = w.requestIdleCallback(() => void load(), { timeout: 3000 });
      else timers.push(window.setTimeout(() => void load(), 1500));
    };

    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          near = true;
          io.disconnect();
          begin();
        }
      },
      { rootMargin: "150% 0px" },
    );
    io.observe(film);
    const onLoad = () => {
      loaded = true;
      begin();
    };
    if (!loaded) window.addEventListener("load", onLoad, { once: true });

    return () => {
      cancelled = true;
      io.disconnect();
      window.removeEventListener("load", onLoad);
      timers.forEach((t) => window.clearTimeout(t));
      const w = window as Window & { cancelIdleCallback?: (id: number) => void };
      if (idleId !== null) w.cancelIdleCallback?.(idleId);
      controller?.abort();
      video.removeEventListener("error", onError);
      readyRef.current = false;
      try {
        video.pause();
      } catch {
        /* ignore */
      }
      delete video.dataset.ready;
      if (video.getAttribute("src")) {
        video.removeAttribute("src");
        video.load();
      }
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [mode, gate]);

  /* ---------------- Scroll driver (film + stills) ---------------- */
  useGSAP(
    () => {
      if (mode !== "film" && mode !== "stills") return;
      const mm = gsap.matchMedia();
      mm.add({ motion: MOTION_QUERY, desktop: DESKTOP_MEDIA }, (context) => {
        const conditions = (context.conditions ?? {}) as { motion?: boolean; desktop?: boolean };
        if (!conditions.motion || !motionAllowed()) return;
        const portrait = !conditions.desktop;
        const film = filmRef.current;
        const stage = stageRef.current;
        const frame = frameRef.current;
        const win = windowRef.current;
        const backdrop = backdropRef.current;
        const scrim = scrimRef.current;
        const dim = dimRef.current;
        const sheet = sheetRef.current;
        const cue = cueRef.current;
        const roomText = roomTextRef.current;
        const total = totalRef.current;
        if (!film || !stage || !frame || !win || !backdrop || !scrim || !dim || !sheet || !cue || !roomText || !total) return;
        const video = videoRef.current;
        const beatEls = Array.from(film.querySelectorAll<HTMLElement>("[data-beat-panel]"));
        const stills = stillRefs.current.filter((el): el is HTMLDivElement => Boolean(el));
        const table = TOTALS[cut];

        // Start from the server state: living room, $0, first still, sheet on, closing total off.
        const shown = { room: 0, steps: 0, still: 0 };
        roomText.textContent = ROOMS[0].name;
        total.textContent = formatUSD(0);
        setOn(sheet, true);
        setOn(stageEndRef.current, false);
        stills.forEach((el, i) => {
          el.dataset.active = String(i === 0);
          el.style.transform = "";
        });

        // The running figure changes its letters in place: a new text node per frame would count as a new part
        // of the page and wake whatever watches for those. Looked up each time: a browser that translates the page
        // puts elements of its own in the place of the letters.
        const write = (n: number) => {
          const text = formatUSD(n);
          if (total.textContent === text) return;
          const digits = total.firstChild;
          if (digits instanceof Text && !digits.nextSibling) digits.data = text;
          else total.textContent = text;
        };
        const count = { v: 0 };
        let countTween: gsap.core.Tween | null = null;
        const showTotal = (value: number) => {
          countTween?.kill();
          countTween = gsap.to(count, {
            v: value,
            duration: 0.35,
            ease: EASE.count.gsap,
            onUpdate: () => write(Math.round(count.v)),
            onComplete: () => write(value),
          });
        };

        /** Updates the HUD (and the stills) for the frame on screen at video time d. */
        const applyTime = (d: number) => {
          const room = roomIndexAt(d);
          if (room !== shown.room) {
            shown.room = room;
            roomText.textContent = ROOMS[room].name;
            riseIn(roomText);
          }
          const steps = stepsReachedAt(cut, d);
          if (steps !== shown.steps) {
            shown.steps = steps;
            showTotal(steps ? table[steps - 1].total : 0);
          }
          if (mode === "stills" && stills.length) {
            const s = stillIndexAt(d);
            if (s !== shown.still) {
              shown.still = s;
              stills.forEach((el, i) => {
                el.dataset.active = String(i === s);
              });
            }
            // Slow push-in on the active still across its room(s).
            const from = ROOMS.find((r) => r.id === STILLS[s].fromRoom)?.at ?? 0;
            const nextStill = STILLS[s + 1];
            const to = nextStill ? (ROOMS.find((r) => r.id === nextStill.fromRoom)?.at ?? TOUR_DURATION) : TOUR_DURATION;
            const k = Math.min(1, Math.max(0, (d - from) / Math.max(0.001, to - from)));
            stills[s].style.transform = `scale(${(1 + STILL_PUSH * k).toFixed(4)})`;
          }
        };

        // Seek driver (motion.md §3.5): one seek at a time, and only when another picture of the film is due.
        // It aims at the middle of the picture's time, where no rounding ends up in the one before.
        let wantSeek = false;
        const seek = () => {
          if (!video || !readyRef.current) return;
          if (video.seeking) {
            wantSeek = true;
            return;
          }
          const end = (Number.isFinite(video.duration) && video.duration > 0 ? video.duration : TOUR_DURATION) - TOUR_END_GUARD;
          const due = frameAt(Math.min(targetRef.current, end));
          if (due !== frameAt(video.currentTime)) video.currentTime = frameMiddle(due);
          else applyTime(video.currentTime); // after a rebuild the picture can be right and the sheet still at the start
        };
        const onSeeked = () => {
          if (!video) return;
          applyTime(video.currentTime);
          if (wantSeek) {
            wantSeek = false;
            seek();
          }
        };
        if (mode === "film" && video) {
          video.addEventListener("seeked", onSeeked);
          seekRef.current = seek;
        }

        // The window opens: inset 16:9 frame (desktop clip-path) or 0.9 scale (portrait) -> full-bleed. The sheet
        // stands on its lower edge, the cue under it. Written to these three parts alone: a variable on the film
        // would restyle everything in it, and lay it out again, in every frame.
        const ease = gsap.parseEase(EASE.inOut.gsap);
        const geo = () => windowGeometry(stage.clientHeight || window.innerHeight, portrait);
        let closed = geo();
        let shut = 1; // 1 = closed, as at the start; 0 = open
        const openTo = (p: number) => {
          const k = 1 - ease(Math.min(1, Math.max(0, p / WINDOW_OPEN_END)));
          if (k === shut) return;
          shut = k;
          if (k === 1) {
            // Closed belongs to the CSS: the same picture as before the scripts, also while the browser is resized.
            [win, sheet, cue].forEach((el) => ["transform", "clip-path", "border-radius"].forEach((name) => el.style.removeProperty(name)));
            return;
          }
          if (portrait) {
            win.style.transform = `scale(${(1 - (1 - closed.s) * k).toFixed(5)})`;
            win.style.borderRadius = px(6 * k);
          } else {
            // Open means no clip at all: one of zero would still be cut out of every picture of the film.
            win.style.clipPath = k ? `inset(${px(closed.it * k)} ${px(closed.ix * k)} ${px(closed.ib * k)} round ${px(6 * k)})` : "none";
            cue.style.transform = `translate3d(0, ${px(closed.ib * (1 - k))}, 0)`;
          }
          sheet.style.transform = `translate3d(0, ${px(-closed.ib * k)}, 0)`;
        };

        const state = { p: 0 };
        let measuring = false;
        /** Window, sheet, line and captions for track progress p (no video work). */
        const setStage = (p: number) => {
          openTo(p);
          const ended = p >= FILM_END;
          setOn(sheet, !ended);
          setOn(stageEndRef.current, p >= FILM_END + 0.005);
          setOn(cue, p <= 0.02);
          if (flownRef.current) flownRef.current.style.transform = `scaleX(${Math.min(1, Math.max(0, (p - WINDOW_OPEN_END) / (FILM_END - WINDOW_OPEN_END))).toFixed(4)})`;
          // One caption at a time (tourData BEATS), none over the closing total.
          beatEls.forEach((el, i) => setOn(el, p >= BEATS[i].from && p < BEATS[i].to));
        };
        /** Puts the frame and the HUD in step with track progress p. */
        const syncTo = (p: number) => {
          targetRef.current = videoTimeAt(p);
          if (mode === "film") seek();
          else applyTime(targetRef.current);
          setStage(p);
        };

        const notify = (active: boolean) => window.dispatchEvent(new CustomEvent("evalative:cinema", { detail: { active } }));

        const tl = gsap.timeline({
          defaults: { ease: EASE.scrub.gsap },
          scrollTrigger: {
            trigger: film,
            start: "top top",
            end: "bottom bottom",
            scrub: followTime(),
            invalidateOnRefresh: true, // a refresh during the catch-up then ends it, instead of leaving it halfway
            // A refresh winds the timeline back to its start while it measures. The video must not go along: it
            // would show its first picture, and the total would count up from zero again.
            onRefreshInit: () => {
              measuring = true;
            },
            // Then the timeline moves to its place with its events suppressed (a reload or a fast jump past
            // the film), so onUpdate never runs: without this the scroll cue stayed on.
            onRefresh: (self) => {
              measuring = false;
              closed = geo();
              shut = -1; // written anew for the new size
              syncTo(self.progress);
            },
            onToggle: (self) => notify(self.isActive),
          },
        });
        tl.to(state, { p: 1, duration: 1, onUpdate: () => measuring || syncTo(state.p) }, 0);
        tl.fromTo(scrim, { opacity: 0 }, { opacity: 1, duration: WINDOW_OPEN_END, ease: EASE.inOut.gsap }, 0);
        // Once full-bleed, the stage behind the frame turns to the plain ground (what the end recede shows).
        tl.fromTo(backdrop, { opacity: 0 }, { opacity: 1, duration: 0.004 }, WINDOW_OPEN_END - 0.004);
        // End: hold the last frame, recede to 0.94 and dim.
        tl.fromTo(frame, { scale: 1 }, { scale: 0.94, duration: 1 - FILM_END, ease: EASE.inOut.gsap }, FILM_END);
        tl.fromTo(dim, { opacity: 0 }, { opacity: 1, duration: 1 - FILM_END, ease: EASE.inOut.gsap }, FILM_END);
        // A rebuild (film -> stills after a decode error, a resize) can happen anywhere on the
        // track: put the window, cue, sheet, closing total and captions in step with the scroll at once.
        if (tl.scrollTrigger) setStage(tl.scrollTrigger.progress);

        // What moves or fades has a layer of its own for as long as the film is on screen. Given at the first
        // step, or taken away while the scrub still runs out, the whole picture would be drawn anew in the
        // middle of a movement. The window itself only moves in portrait; on desktop it is clipped.
        const layers: [HTMLElement, string][] = [
          [frame, "transform"],
          [scrim, "opacity"],
          [dim, "opacity"],
          [sheet, "transform"],
        ];
        if (portrait) layers.push([win, "transform"]);
        const promote = (on: boolean) => {
          layers.forEach(([el, what]) => {
            el.style.willChange = on ? what : "";
          });
        };
        // On a slow computer the wheel's smoothing is given up at some point, often during the film itself: the
        // film then needs its own again. Read when it comes on screen and whenever a scroll begins.
        const follow = () => {
          const scrub = tl.scrollTrigger?.getTween();
          const time = followTime();
          if (scrub && scrub.duration() !== time) scrub.duration(time);
        };
        ScrollTrigger.addEventListener("scrollStart", follow);
        ScrollTrigger.create({
          trigger: film,
          start: "top bottom",
          end: "bottom top",
          onRefresh: (self) => promote(self.isActive), // a refresh does not report a change by onToggle
          onToggle: (self) => {
            promote(self.isActive);
            if (self.isActive) follow();
          },
        });

        return () => {
          countTween?.kill();
          ScrollTrigger.removeEventListener("scrollStart", follow);
          if (video) video.removeEventListener("seeked", onSeeked);
          seekRef.current = null;
          openTo(0);
          promote(false);
          notify(false);
        };
      });
      return () => mm.revert();
    },
    { scope: trackRef, dependencies: [mode, cut], revertOnUpdate: true },
  );

  const showFilm = mode !== "static";

  return (
    <div ref={trackRef} className="cinema-track" data-cinema="" data-mode={mode} data-cut={cut}>
      <style dangerouslySetInnerHTML={{ __html: CINEMA_CSS }} />

      {showFilm ? (
        <div ref={filmRef} className="cinema-film" data-theme="ink">
          <div ref={stageRef} className="cinema-stage">
            <div ref={backdropRef} className="cinema-backdrop" />
            <div ref={frameRef} className="cinema-frame">
              <div ref={windowRef} className="cinema-window">
                <div className="cinema-poster cinema-poster--landscape">
                  <Image src={TOUR_MEDIA.landscape.poster.src} alt="" fill sizes="100vw" quality={70} style={{ objectFit: "cover" }} />
                </div>
                <div className="cinema-poster cinema-poster--portrait">
                  <Image src={TOUR_MEDIA.portrait.poster.src} alt="" fill sizes="100vw" quality={70} style={{ objectFit: "cover" }} />
                </div>
                {mode === "stills"
                  ? STILLS.map((still, i) => (
                      <div
                        key={still.id}
                        ref={(el) => {
                          stillRefs.current[i] = el;
                        }}
                        className="cinema-still"
                        data-active={i === 0 ? "true" : "false"}
                        style={{ "--still-focus": still.focus } as CSSProperties}
                      >
                        <Image
                          src={still.src}
                          alt=""
                          fill
                          sizes="(max-aspect-ratio: 4/5) 200vw, 100vw"
                          quality={70}
                          className="cinema-still__img"
                          style={{ objectFit: "cover" }}
                        />
                      </div>
                    ))
                  : null}
                {mode !== "stills" ? (
                  <video
                    ref={videoRef}
                    className="cinema-video"
                    muted
                    playsInline
                    preload="none"
                    aria-hidden="true"
                    tabIndex={-1}
                    disablePictureInPicture
                    disableRemotePlayback
                  />
                ) : null}
                <div ref={scrimRef} className="cinema-scrim" />
                <div ref={dimRef} className="cinema-dim" />
              </div>
            </div>
          </div>

          <div className="cinema-hud">
            <p ref={cueRef} className="cinema-cue cinema-fade" data-on="true" aria-hidden="true">
              {TOUR_COPY.scrollCue}
            </p>
            <div ref={sheetRef} className="cinema-sheet cinema-fade" data-on="true">
              <a href={`#${endId}`} className="cinema-skip">
                {TOUR_COPY.skip}
              </a>
              <div className="cinema-where" aria-hidden="true">
                <p className="cinema-name">
                  <span ref={roomTextRef} className="cinema-name__text" data-cinema-room="">
                    {ROOMS[0].name}
                  </span>
                </p>
                <p className="cinema-small" data-cinema-label="">
                  {LABEL}
                </p>
              </div>
              <div className="cinema-beats">
                {BEATS.map((beat) => (
                  <p key={beat.id} className="cinema-beat" data-beat-panel="" data-on="false">
                    {beat.text}
                  </p>
                ))}
              </div>
              <div className="cinema-sum" aria-hidden="true">
                <p className="cinema-small">{TOUR_COPY.totalCaption}</p>
                <p className="cinema-sum__value">
                  <span ref={totalRef} data-cinema-total="">
                    {formatUSD(0)}
                  </span>
                </p>
              </div>
              <div className="cinema-line" aria-hidden="true">
                <span ref={flownRef} />
              </div>
            </div>
            <div ref={stageEndRef} className="cinema-stage-end cinema-fade" data-on="false" aria-hidden="true">
              <div>
                <p className="cinema-stage-end__pieces">{TOUR_COPY.piecesLine(summary.count)}</p>
                <p className="cinema-stage-end__total">{formatUSD(summary.total)}</p>
                <p className="cinema-stage-end__note">{TOUR_COPY.stageEndNote}</p>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Styles (scoped to .cinema-*; served with the HTML, so they apply    */
/* before first paint)                                                 */
/* ------------------------------------------------------------------ */

const CINEMA_CSS = `
.cinema-track{position:relative}
.cinema-film{display:none}
html.motion-ok .cinema-track[data-mode="pending"] .cinema-film,
.cinema-track[data-mode="film"] .cinema-film,
.cinema-track[data-mode="stills"] .cinema-film{display:block}
@media (prefers-reduced-motion: reduce){.cinema-track .cinema-film{display:none!important}}
@media print{.cinema-track .cinema-film{display:none!important}}

/* Film track: 500svh desktop / 400svh portrait (the travel is that minus the 100svh stage). */
.cinema-film{
  --cin-vh:1vh;
  position:relative;isolation:isolate;
  --cin-screen:calc(var(--cin-vh) * 100);
  --cin-travel:calc(var(--cin-vh) * 300);
  /* Where the window stands at the start. Fixed: the scroll moves the parts themselves (openTo). */
  --cin-ix:5vw;--cin-it:calc(var(--cin-vh) * 5);--cin-ib:calc(var(--cin-vh) * 5);
  --cin-s:0.9;--cin-r:6px;
  height:calc(var(--cin-screen) + var(--cin-travel));
}
@supports (height:1svh){.cinema-film{--cin-vh:1svh}}
@media ${DESKTOP_MEDIA}{
  .cinema-film{
    --cin-travel:calc(var(--cin-vh) * 400);
    --cin-fw:min(100vw - 2 * var(--gutter), 1296px, (var(--cin-screen) - 128px) * 16 / 9);
    --cin-ix:calc((100vw - var(--cin-fw)) / 2);
    --cin-it:88px;
    --cin-ib:calc(var(--cin-screen) - 88px - var(--cin-fw) * 9 / 16);
    --cin-s:1;
  }
}

.cinema-stage{position:sticky;top:0;z-index:1;height:var(--cin-screen);overflow:hidden}
.cinema-backdrop{position:absolute;inset:0;background:var(--ground);opacity:0}
.cinema-frame{position:absolute;inset:0;transform-origin:50% 50%}
/* Covers the half pixel of bright film that shines past the dimmed picture's edge while it recedes. */
.cinema-frame::after{content:"";position:absolute;inset:-2px;border:2.5px solid var(--ground)}
.cinema-window{position:absolute;inset:0;overflow:hidden;background:var(--ground);border-radius:var(--cin-r);transform:scale(var(--cin-s))}
@media ${DESKTOP_MEDIA}{
  .cinema-window{border-radius:0;transform:none;clip-path:inset(var(--cin-it) var(--cin-ix) var(--cin-ib) var(--cin-ix) round var(--cin-r))}
}
.cinema-poster{position:absolute;inset:0}
.cinema-poster--landscape{display:none}
@media ${DESKTOP_MEDIA}{
  .cinema-poster--landscape{display:block}
  .cinema-poster--portrait{display:none}
}
.cinema-video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity 400ms linear}
.cinema-video[data-ready="true"]{opacity:1}
.cinema-still{position:absolute;inset:0;opacity:0;transition:opacity 800ms var(--ease-inout);transform-origin:50% 50%}
/* Only the still that shows is pushed in, a little with every frame: without a layer the photo would be drawn anew each time. */
.cinema-still[data-active="true"]{opacity:1;will-change:transform}
.cinema-still__img{object-position:var(--still-focus, 50% 50%)}
@media ${DESKTOP_MEDIA}{.cinema-still__img{object-position:50% 50%}}
.cinema-scrim{position:absolute;inset:0;opacity:0;background:linear-gradient(180deg, rgb(18 11 14 / .3) 0%, rgb(18 11 14 / 0) 20%, rgb(18 11 14 / 0) 66%, rgb(18 11 14 / .5) 100%)}
.cinema-dim{position:absolute;inset:0;opacity:0;background:rgb(18 11 14 / .76)}

/* Everything one reads on the film. The sheet keeps its width and stands inside the window from the
   start; only its transform follows the window's lower edge. Contained (its size is given), so that the running
   figure in it does not have the whole page laid out again. */
.cinema-hud{contain:size layout;position:sticky;top:0;z-index:3;height:var(--cin-screen);margin-top:calc(var(--cin-screen) * -1);pointer-events:none;color:var(--light);font-family:var(--font-montserrat)}
.cinema-hud p{margin:0}
.cinema-sheet{position:absolute;left:5vw;right:5vw;bottom:14px;transform:translate3d(0,calc(var(--cin-ib) * -1),0);display:grid;grid-template-columns:minmax(0,1fr) auto;column-gap:16px;padding:14px 18px 16px;border:1px solid rgb(255 255 255 / .14);border-radius:18px;background:rgb(20 12 16 / .84)}
/* The way past the film, in reach for as long as the sheet is there. */
.cinema-skip{position:absolute;right:-1px;bottom:calc(100% + 10px);display:inline-flex;align-items:center;min-height:44px;padding:0 20px;border:1px solid rgb(255 255 255 / .22);border-radius:999px;background:rgb(20 12 16 / .84);color:var(--light);font-size:15px;font-weight:600;line-height:1.3;white-space:nowrap;pointer-events:auto;transition:background-color 200ms ease-out}
.cinema-skip:hover{background:rgb(20 12 16)}
.cinema-sheet[data-on="false"]:not(:focus-within) .cinema-skip{pointer-events:none}
.cinema-sheet[data-on="false"]:focus-within{opacity:1}
.cinema-name{font-family:var(--letters);font-size:28px;font-weight:500;line-height:1.1;white-space:nowrap}
.cinema-name__text{display:inline-block}
.cinema-small{font-size:14px;font-weight:500;line-height:1.35;color:var(--soft)}
.cinema-name + .cinema-small{margin-top:3px}
.cinema-sum{display:flex;flex-direction:column-reverse;justify-content:flex-end;align-items:flex-end;gap:3px;text-align:right;white-space:nowrap}
.cinema-sum__value{font-family:var(--letters);font-size:28px;font-weight:500;line-height:1.1;font-variant-numeric:lining-nums tabular-nums;color:var(--gold-text)}
.cinema-line{grid-column:1 / -1;order:1;height:1px;margin-block:12px 11px;background:var(--line)}
.cinema-line span{display:block;height:2px;margin-top:-.5px;background:var(--gold);transform:scaleX(0);transform-origin:0 50%}
@media (max-width:359px){.cinema-sum .cinema-small{white-space:normal;max-width:7.6em}}
@media (max-width:339px){.cinema-name,.cinema-sum__value{font-size:24px}}
/* Captions: one at a time in one place on the sheet, clear of the price tags in the film. Opacity only: they
   stay in the accessibility tree (they are the film's text alternative). The outgoing one is gone before the
   next one starts (0.2 s out, 0.2 s delay in). */
.cinema-beats{grid-column:1 / -1;order:2;display:grid;align-items:center;min-height:4.35em;font-size:16px;font-weight:500;line-height:1.45}
@media (min-width:700px){.cinema-beats{min-height:1.45em}}
.cinema-beat{grid-area:1 / 1;text-wrap:pretty;opacity:0;transform:translateY(8px);transition:opacity 200ms ease-out,transform 0s linear 200ms}
.cinema-beat[data-on="true"]{opacity:1;transform:none;transition:opacity 500ms var(--ease-enter) 200ms,transform 700ms var(--ease-enter) 200ms}
/* Under the window, until the scroll starts. */
.cinema-cue{position:absolute;left:0;right:0;bottom:calc(var(--cin-vh) * 2.5 - 10px);text-align:center;font-size:14px;font-weight:500;line-height:20px;color:var(--soft)}
@media ${DESKTOP_MEDIA}{
  .cinema-sheet{left:0;right:0;margin-inline:auto;bottom:24px;width:max(calc(var(--cin-fw) - 48px),min(760px,90vw));grid-template-columns:minmax(190px,auto) minmax(0,1fr) minmax(168px,auto);align-items:center;column-gap:0;padding:20px 28px 22px}
  .cinema-name{font-size:30px;line-height:1.05}
  .cinema-sum{gap:4px}
  .cinema-sum__value{font-size:36px;line-height:1}
  .cinema-beats{grid-column:auto;order:0;min-height:3em;padding-inline:clamp(20px, 2.4vw, 36px);margin-inline:clamp(20px, 2.4vw, 36px);border-inline:1px solid var(--line);font-size:17px;line-height:1.5}
  .cinema-beat{max-width:34em}
  .cinema-line{margin-block:18px 0}
  .cinema-cue{bottom:auto;top:calc(var(--cin-screen) - var(--cin-ib) + 20px)}
}
.cinema-fade{transition:opacity 600ms var(--ease-enter),visibility 0s linear 0s}
.cinema-fade[data-on="false"]{opacity:0;visibility:hidden;transition:opacity 300ms ease-out,visibility 0s linear 300ms}
/* The captions on the sheet stay readable for screen readers. */
.cinema-sheet[data-on="false"]{visibility:visible}
/* The total, large, on the dimmed last frame. */
.cinema-stage-end{position:absolute;inset:0;display:grid;place-items:center;padding:24px;text-align:center}
.cinema-stage-end > div{transition:transform 900ms var(--ease-enter)}
.cinema-stage-end[data-on="false"] > div{transform:translateY(16px);transition-duration:300ms}
.cinema-stage-end__pieces{font-size:clamp(1rem, .9rem + .4vw, 1.25rem);font-weight:500;line-height:1.5}
.cinema-stage-end .cinema-stage-end__total{margin-block:.06em .1em;font-family:var(--letters);font-size:clamp(5rem, 3.2rem + 8.6vw, 12rem);font-weight:500;line-height:1;letter-spacing:-.02em;font-variant-numeric:lining-nums;color:var(--gold-text)}
.cinema-stage-end__note{font-size:16px;font-weight:500;line-height:1.5;color:var(--soft)}
`;
