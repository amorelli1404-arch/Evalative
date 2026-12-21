"use client";

// components/marketing/motion/CinematicTour.tsx
//
// Chapter 01's film: "window opens, then fly" (build-spec §2, OWNER FINAL
// DECISIONS). Below the ivory opener a 16:9 inset frame shows the poster;
// as the visitor scrolls it grows to full-bleed, then the scroll scrubs our
// pre-rendered fly-through of a COMPUTER-GENERATED concept home with demo
// prices, with HTML beats, a room chip, the running "Demo furniture total"
// and the persistent "Demo prices · Concept home" label on top. The track
// ends on the last frame, dimmed, with the total.
//
// Modes (data-mode on .cinema-track):
//   pending  server render and first client render. CSS decides: under
//            html.motion-ok the film layout (poster in the inset frame),
//            otherwise the static 3-up. Heights come from CSS, so the
//            common case paints at its final height (no CLS).
//   film     motion OK (reduced motion off, failsafe not fired) and the
//            heavy-media gate passes (no Save-Data, not slow-2g/2g/3g,
//            IntersectionObserver + fetch + createObjectURL). The video is
//            fetched whole as a blob near the viewport, after load + idle.
//   stills   film, but the fetch fails, loadeddata misses 10 s, play() is
//            rejected (iOS Low Power Mode), the first seeked misses 2 s, or
//            video.error fires. Same track and beats; the stage crossfades
//            three stills at the room changes and the total still steps.
//   static   no JS, reduced motion (also when switched on mid-visit), or the
//            gate fails. No sticky, no clip, no count: a 3-up of stills with
//            captions. ChTours' ink end card (totals, CTA, credit) follows in
//            every mode.
//
// Honesty: every figure comes from tourData.ts, from the table of the file
// actually shown (landscape 11 / $65,900, portrait 10 / $63,000; stills and
// static use landscape). In film mode the HUD follows the frame the video
// has actually shown (video.currentTime after each seek), so the HTML total
// never shows a piece the film has not tagged yet; while the video is still
// loading it stays at $0 on the poster.
//
// Motion rules: the frame open/grow and the end recede are scrubbed (the
// only scrubbed layer); text never scrubs. Overlays rise 8px + fade 0.6s
// expo.out when they enter; beat text uses LineReveal, once. iOS/portrait:
// no clip-path animation over the video (R15); an inner frame scales
// 0.9 -> 1 with its radius 4px -> 0 instead. Never ScrollTrigger pin,
// normalizeScroll, Lenis, autoplay or sound.
//
// Accessibility: the video and the HUD are aria-hidden; their content
// exists as text (beats here, the sr-only total sentence in the end card).
// The first focusable item in the track is "Skip the tour film" -> the end
// card. Nothing in the track takes focus on scroll.
//
// Header (D13): dispatches window "evalative:cinema" { active } on the
// track's ScrollTrigger toggle; Header.tsx (WP-F) hides on scroll down
// while active.
//
// CSS lives in CINEMA_CSS below (scoped to .cinema-* class names) because
// app/globals.css belongs to WP-A. It never uses overflow hidden on an
// ancestor of the sticky stage.

import Image from "next/image";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { gsap, markMotionDone, motionAllowed, ScrollTrigger, useGSAP } from "./gsap";
import { heavyMediaAllowed } from "./useMotionOK";
import LineReveal, { buildLineReveal } from "./LineReveal";
import { EASE, MOTION_QUERY, SCROLL } from "./tokens";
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
  /** Target of "Skip the tour film" (the end card). */
  endId?: string;
  onStateChange?: (state: TourState) => void;
}

const REDUCE_QUERY = "(prefers-reduced-motion: reduce)";
/** Matches PORTRAIT_QUERY's complement; keep the two in step. */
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

/** Frame geometry of the inset "window" at p = 0, in px (matches the CSS defaults in CINEMA_CSS). */
function windowGeometry(stageHeight: number, portrait: boolean) {
  const vw = window.innerWidth; // CSS uses 100vw too, so build-time values match the pre-paint state
  const h = stageHeight;
  if (portrait) return { ix: 0.05 * vw, it: 0.05 * h, ib: 0.05 * h, s: 0.9 };
  const gutter = vw >= 1024 ? 48 : 32;
  const fw = Math.min(vw - 2 * gutter, 1104, ((h - 128) * 16) / 9);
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

/** Fraction of the viewport height under which a beat panel has faded out (keeps it clear of the HUD chips). */
const BEAT_FADE_LINE = 0.35;

/** "Demo prices · Concept home" that only ever breaks after the dot (portrait room chip). */
const SUB_LABEL = TOUR_COPY.cornerLabel
  .split(" · ")
  .map((part) => part.replace(/ /g, "\u00A0"))
  .join("\u00A0· ");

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
  const videoRef = useRef<HTMLVideoElement>(null);
  const scrimRef = useRef<HTMLDivElement>(null);
  const dimRef = useRef<HTMLDivElement>(null);
  const chipRoomRef = useRef<HTMLParagraphElement>(null);
  const roomTextRef = useRef<HTMLSpanElement>(null);
  const chipTotalRef = useRef<HTMLDivElement>(null);
  const totalRef = useRef<HTMLSpanElement>(null);
  const stageEndRef = useRef<HTMLDivElement>(null);
  const cueRef = useRef<HTMLParagraphElement>(null);
  const beatsRef = useRef<HTMLDivElement>(null);
  const stillRefs = useRef<(HTMLDivElement | null)[]>([]);

  // Shared between the loader (effect) and the seek driver (GSAP build).
  const readyRef = useRef(false);
  const targetRef = useRef(0);
  const seekRef = useRef<(() => void) | null>(null);

  // Gate, decided once per mount (file choice included). Motion stays live:
  // turning reduced motion on mid-visit drops to static.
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
    const mo = new MutationObserver(update);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => {
      offMedia();
      mo.disconnect();
    };
  }, []);

  const mode: TourMode = !gate ? "pending" : !motionOK || !gate.heavy ? "static" : failed ? "stills" : "film";
  const cut: TourCut = mode === "film" && gate ? gate.cut : "landscape";
  const summary = tourSummary(cut);

  useEffect(() => {
    onStateChange?.({ mode, cut });
  }, [mode, cut, onStateChange]);

  // Track height changes with the mode (pending -> static, film -> static):
  // re-measure every ScrollTrigger below.
  useEffect(() => {
    if (mode === "pending") return;
    const id = window.requestAnimationFrame(() => ScrollTrigger.refresh());
    return () => window.cancelAnimationFrame(id);
  }, [mode]);

  /* ---------------- Beat panels fade before they reach the HUD ---------------- */
  useEffect(() => {
    if (mode !== "film" && mode !== "stills") return;
    const beats = beatsRef.current;
    if (!beats || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          const line = e.rootBounds?.top ?? window.innerHeight * BEAT_FADE_LINE;
          setFlag(e.target, "data-past", e.boundingClientRect.top < line);
        }),
      { rootMargin: `-${BEAT_FADE_LINE * 100}% 0px 0px 0px`, threshold: [0, 1] },
    );
    beats.querySelectorAll(".cinema-beat").forEach((el) => io.observe(el));
    return () => io.disconnect();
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
      mm.add({ motion: MOTION_QUERY, portrait: PORTRAIT_QUERY }, (context) => {
        const conditions = (context.conditions ?? {}) as { motion?: boolean; portrait?: boolean };
        if (!conditions.motion || !motionAllowed()) return;
        const portrait = Boolean(conditions.portrait);
        const film = filmRef.current;
        const stage = stageRef.current;
        const frame = frameRef.current;
        const backdrop = backdropRef.current;
        const scrim = scrimRef.current;
        const dim = dimRef.current;
        const roomText = roomTextRef.current;
        const total = totalRef.current;
        if (!film || !stage || !frame || !backdrop || !scrim || !dim || !roomText || !total) return;
        const video = videoRef.current;
        const stills = stillRefs.current.filter((el): el is HTMLDivElement => Boolean(el));
        const table = TOTALS[cut];

        // Start from the server state: living room, $0, first still, chips on, end card off.
        const shown = { room: 0, steps: 0, still: 0 };
        roomText.textContent = ROOMS[0].chip;
        total.textContent = formatUSD(0);
        setOn(chipRoomRef.current, true);
        setOn(chipTotalRef.current, true);
        setOn(stageEndRef.current, false);
        stills.forEach((el, i) => {
          el.dataset.active = String(i === 0);
          el.style.transform = "";
        });

        const count = { v: 0 };
        let countTween: gsap.core.Tween | null = null;
        const showTotal = (value: number) => {
          countTween?.kill();
          countTween = gsap.to(count, {
            v: value,
            duration: 0.35,
            ease: EASE.count.gsap,
            onUpdate: () => {
              total.textContent = formatUSD(Math.round(count.v));
            },
            onComplete: () => {
              total.textContent = formatUSD(value);
            },
          });
        };

        /** Updates the HUD (and the stills) for the frame on screen at video time d. */
        const applyTime = (d: number) => {
          const room = roomIndexAt(d);
          if (room !== shown.room) {
            shown.room = room;
            roomText.textContent = ROOMS[room].chip;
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

        // Seek driver (motion.md §3.5): coalesce while seeking, skip deltas under 1/60 s.
        let wantSeek = false;
        const seek = () => {
          if (!video || !readyRef.current) return;
          if (video.seeking) {
            wantSeek = true;
            return;
          }
          const end = (Number.isFinite(video.duration) && video.duration > 0 ? video.duration : TOUR_DURATION) - TOUR_END_GUARD;
          const target = Math.min(targetRef.current, end);
          if (Math.abs(video.currentTime - target) >= 1 / 60) video.currentTime = target;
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

        const state = { p: 0 };
        /** HUD and beat flags for track progress p (no video work). */
        const setFlags = (p: number) => {
          const ended = p >= FILM_END;
          setOn(chipRoomRef.current, !ended);
          setOn(chipTotalRef.current, !ended);
          setOn(stageEndRef.current, p >= FILM_END + 0.005);
          setOn(cueRef.current, p <= 0.02);
          // Beats only once the window is open, and none over the end card.
          setFlag(film, "data-open", p >= WINDOW_OPEN_END);
          setFlag(beatsRef.current, "data-ended", ended);
        };
        const onProgress = () => {
          const p = state.p;
          targetRef.current = videoTimeAt(p);
          if (mode === "film") seek();
          else applyTime(targetRef.current);
          setFlags(p);
        };

        const geo = () => windowGeometry(stage.clientHeight || window.innerHeight, portrait);
        const notify = (active: boolean) => window.dispatchEvent(new CustomEvent("evalative:cinema", { detail: { active } }));

        const tl = gsap.timeline({
          defaults: { ease: EASE.scrub.gsap },
          scrollTrigger: {
            trigger: film,
            start: "top top",
            end: "bottom bottom",
            scrub: SCROLL.scrubSmooth,
            invalidateOnRefresh: true,
            onToggle: (self) => {
              notify(self.isActive);
              frame.style.willChange = self.isActive ? "transform" : "";
            },
          },
        });
        tl.to(state, { p: 1, duration: 1, onUpdate: onProgress }, 0);
        // Window opens: inset 16:9 frame (desktop clip-path) or 0.9 scale (portrait) -> full-bleed.
        tl.fromTo(
          film,
          {
            "--cin-ix": () => `${geo().ix}px`,
            "--cin-it": () => `${geo().it}px`,
            "--cin-ib": () => `${geo().ib}px`,
            "--cin-s": () => geo().s,
            "--cin-r": "4px",
          },
          { "--cin-ix": "0px", "--cin-it": "0px", "--cin-ib": "0px", "--cin-s": 1, "--cin-r": "0px", duration: WINDOW_OPEN_END, ease: EASE.inOut.gsap },
          0,
        );
        tl.fromTo(scrim, { opacity: 0 }, { opacity: 1, duration: WINDOW_OPEN_END, ease: EASE.inOut.gsap }, 0);
        // Once full-bleed, the stage behind the frame turns ink (so the end recede reveals ink, not ivory).
        tl.fromTo(backdrop, { opacity: 0 }, { opacity: 1, duration: 0.004 }, WINDOW_OPEN_END - 0.004);
        // End: hold the last frame, recede to 0.94 and dim to ink 70%.
        tl.fromTo(frame, { scale: 1 }, { scale: 0.94, duration: 1 - FILM_END, ease: EASE.inOut.gsap }, FILM_END);
        tl.fromTo(dim, { opacity: 0 }, { opacity: 1, duration: 1 - FILM_END, ease: EASE.inOut.gsap }, FILM_END);
        // A rebuild (film -> stills after a decode error, a resize) can happen anywhere on the
        // track: put the HUD flags (cue, chips, end card, beats) in step with the scroll at once.
        if (tl.scrollTrigger) setFlags(tl.scrollTrigger.progress);

        // Beat panels rise 8px + fade once when they enter, and their text
        // reveals line by line from the same trigger (so a panel is never
        // empty on screen). Finished beats are never replayed on a rebuild.
        film.querySelectorAll<HTMLElement>("[data-beat-panel]").forEach((panel) => {
          const text = panel.querySelector<HTMLElement>("[data-line-reveal]");
          if (text && !text.hasAttribute("data-motion-done")) buildLineReveal(text, { trigger: panel, start: "top 95%", delay: 0.1 });
          if (panel.hasAttribute("data-motion-done")) return;
          gsap.fromTo(
            panel,
            // opacity, never autoAlpha: visibility:hidden would drop the beat from the accessibility tree.
            { opacity: 0, y: 8 },
            {
              opacity: 1,
              y: 0,
              duration: 0.6,
              ease: EASE.enter.gsap,
              scrollTrigger: { trigger: panel, start: "top 95%", once: true },
              onComplete: () => {
                gsap.set(panel, { clearProps: "transform,opacity" });
                markMotionDone(panel);
              },
            },
          );
        });

        return () => {
          countTween?.kill();
          if (video) video.removeEventListener("seeked", onSeeked);
          seekRef.current = null;
          frame.style.willChange = "";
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
          <a href={`#${endId}`} className="cinema-skip">
            {TOUR_COPY.skip}
          </a>

          <div ref={stageRef} className="cinema-stage">
            <div ref={backdropRef} className="cinema-backdrop" />
            <div ref={frameRef} className="cinema-frame">
              <div className="cinema-window">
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

          <div className="cinema-hud" aria-hidden="true">
            <p ref={chipRoomRef} className="cinema-chip chip-room cinema-fade" data-on="true">
              <span ref={roomTextRef} className="chip-room__text" data-cinema-room="">
                {ROOMS[0].chip}
              </span>
              {/* Portrait layout: the honesty label rides in the room chip (one row of two boxes). */}
              <span className="chip-room__sub" data-cinema-label="">
                {SUB_LABEL}
              </span>
            </p>
            <div ref={chipTotalRef} className="cinema-chip chip-total cinema-fade" data-on="true">
              <span className="chip-total__label">{TOUR_COPY.totalCaption}</span>
              <span ref={totalRef} className="chip-total__value" data-cinema-total="">
                {formatUSD(0)}
              </span>
            </div>
            <p className="cinema-chip chip-corner" data-cinema-label="">
              {TOUR_COPY.cornerLabel}
            </p>
            <p ref={cueRef} className="cinema-cue cinema-fade" data-on="true">
              {TOUR_COPY.scrollCue} <span>↓</span>
            </p>
            <div ref={stageEndRef} className="cinema-stage-end cinema-fade" data-on="false">
              <div className="cinema-stage-end__card">
                <p className="cinema-stage-end__pieces">{TOUR_COPY.piecesLine(summary.count)}</p>
                <p className="cinema-stage-end__total">{formatUSD(summary.total)}</p>
                <p className="cinema-stage-end__note">{TOUR_COPY.stageEndNote}</p>
              </div>
            </div>
          </div>

          <div ref={beatsRef} className="cinema-beats" data-ended="false">
            {BEATS.map((beat) => (
              <div key={beat.id} className="cinema-beat" style={{ "--beat-at": beat.at } as CSSProperties}>
                <div className="cinema-beat__inner">
                  <div className="cinema-beat__panel" data-beat-panel="">
                    <p className="cinema-beat__text">
                      <LineReveal text={beat.text} manual />
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* Static 3-up: the server default without motion; always in the DOM (display: none in film modes; also used in print). */}
      <div className="cinema-static">
        <div className="mx-auto w-full max-w-[1200px] px-5 pb-16 sm:px-8 md:pb-20 lg:px-12">
          <p className="cinema-static__label">Three stills from the demo flight · {TOUR_COPY.cornerLabel}</p>
          <ul className="mt-4 grid list-none gap-6 p-0 md:grid-cols-3 md:gap-8">
            {STILLS.map((still) => (
              <li key={still.id}>
                <figure className="m-0">
                  <div className="relative aspect-video w-full overflow-hidden" style={{ borderRadius: 2, backgroundColor: "#1A1A1A" }}>
                    <Image src={still.src} alt={still.alt} fill sizes="(min-width: 768px) 33vw, 100vw" quality={70} style={{ objectFit: "cover" }} />
                  </div>
                  <figcaption className="cinema-static__caption">
                    <span className="cinema-static__room">{still.room}</span>
                    {" · "}
                    {still.tag.item}, demo price {formatUSD(still.tag.value)}
                  </figcaption>
                </figure>
              </li>
            ))}
          </ul>
        </div>
      </div>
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
.cinema-static{display:block}
html.motion-ok .cinema-track[data-mode="pending"] .cinema-film,
.cinema-track[data-mode="film"] .cinema-film,
.cinema-track[data-mode="stills"] .cinema-film{display:block}
html.motion-ok .cinema-track[data-mode="pending"] .cinema-static,
.cinema-track[data-mode="film"] .cinema-static,
.cinema-track[data-mode="stills"] .cinema-static{display:none}
@media (prefers-reduced-motion: reduce){
  .cinema-track .cinema-film{display:none!important}
  .cinema-track .cinema-static{display:block!important}
}
@media print{
  .cinema-track .cinema-film{display:none!important}
  .cinema-track .cinema-static{display:block!important}
}

/* Film track: 500svh desktop / 400svh portrait (the travel is that minus the 100svh stage). */
.cinema-film{
  --cin-vh:1vh;
  position:relative;isolation:isolate;
  --cin-screen:calc(var(--cin-vh) * 100);
  --cin-travel:calc(var(--cin-vh) * 300);
  --cin-ix:5vw;--cin-it:calc(var(--cin-vh) * 5);--cin-ib:calc(var(--cin-vh) * 5);
  --cin-s:0.9;--cin-r:4px;
  --cin-edge:12px;--cin-chip-top:72px;
  height:calc(var(--cin-screen) + var(--cin-travel));
}
@supports (height:1svh){.cinema-film{--cin-vh:1svh}}
@media ${DESKTOP_MEDIA}{
  .cinema-film{
    --cin-travel:calc(var(--cin-vh) * 400);
    --cin-fw:min(100vw - 64px, 1104px, (var(--cin-screen) - 128px) * 16 / 9);
    --cin-ix:calc((100vw - var(--cin-fw)) / 2);
    --cin-it:88px;
    --cin-ib:calc(var(--cin-screen) - 88px - var(--cin-fw) * 9 / 16);
    --cin-s:1;
    --cin-edge:clamp(24px, 2.5vw, 40px);--cin-chip-top:88px;
  }
}
@media ${DESKTOP_MEDIA} and (min-width:1024px){
  .cinema-film{--cin-fw:min(100vw - 96px, 1104px, (var(--cin-screen) - 128px) * 16 / 9)}
}

.cinema-skip{position:absolute;top:12px;left:16px;z-index:5;width:1px;height:1px;margin:-1px;padding:0;border:0;overflow:hidden;clip:rect(0 0 0 0);clip-path:inset(50%);white-space:nowrap}
.cinema-skip:focus,.cinema-skip:focus-visible{width:auto;height:auto;margin:0;overflow:visible;clip:auto;clip-path:none;padding:10px 16px;background:#FFFFFF;color:#1A1A1A;border:1px solid #1A1A1A;border-radius:2px;font-family:var(--font-montserrat);font-weight:600;font-size:15px;line-height:1.4}

.cinema-stage{position:sticky;top:0;z-index:1;height:var(--cin-screen);overflow:hidden}
.cinema-backdrop{position:absolute;inset:0;background:#1A1A1A;opacity:0}
.cinema-frame{position:absolute;inset:0;transform-origin:50% 50%}
.cinema-window{position:absolute;inset:0;overflow:hidden;background:#1A1A1A;border-radius:var(--cin-r);transform:scale(var(--cin-s))}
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
.cinema-still[data-active="true"]{opacity:1}
.cinema-still__img{object-position:var(--still-focus, 50% 50%)}
@media ${DESKTOP_MEDIA}{.cinema-still__img{object-position:50% 50%}}
.cinema-scrim{position:absolute;inset:0;opacity:0;background:linear-gradient(180deg, rgba(14,14,14,.35) 0%, rgba(14,14,14,0) 22%, rgba(14,14,14,0) 60%, rgba(14,14,14,.55) 100%)}
.cinema-dim{position:absolute;inset:0;opacity:0;background:rgba(26,26,26,.7)}

/* HUD: its own sticky layer above the beats, so the chips and the
   "Demo prices · Concept home" label are never covered. Chips follow the
   inset frame with translate (compositor-only). */
.cinema-hud{position:sticky;top:0;z-index:3;height:var(--cin-screen);margin-top:calc(var(--cin-screen) * -1);pointer-events:none}
.cinema-chip{position:absolute;margin:0;background:#1A1A1A;color:#F7F5EF;font-family:var(--font-plex-mono);font-weight:500;font-size:12px;line-height:1.3;letter-spacing:.08em;text-transform:uppercase;padding:6px 8px;border-radius:2px}
.chip-room{top:var(--cin-chip-top);left:var(--cin-edge);translate:var(--cin-ix) var(--cin-it);max-width:calc(100% - 2 * var(--cin-edge) - 2 * var(--cin-ix) - 11rem - 8px)}
.chip-room__text{display:inline-block}
.chip-room__sub{display:block;margin-top:2px;font-size:11px;letter-spacing:.06em;opacity:.85}
.chip-total{top:var(--cin-chip-top);right:var(--cin-edge);translate:calc(var(--cin-ix) * -1) var(--cin-it);display:flex;flex-direction:column;align-items:flex-end;gap:2px;text-align:right}
.chip-total__label{white-space:nowrap;letter-spacing:.06em}
.chip-total__value{font-family:var(--font-playfair);font-weight:600;font-size:24px;line-height:1.1;letter-spacing:0;text-transform:none;color:#D4AF37;font-variant-numeric:tabular-nums;min-width:7ch}
.chip-corner{display:none}
@media ${DESKTOP_MEDIA}{
  .cinema-chip{background:rgba(26,26,26,.82);padding:6px 10px;max-width:calc(50% - var(--cin-edge) - var(--cin-ix) - 8px)}
  .chip-room__sub{display:none}
  .chip-total__label{letter-spacing:.08em}
  .chip-total__value{font-size:28px}
  .chip-corner{display:block;top:auto;left:auto;bottom:24px;right:var(--cin-edge);translate:calc(var(--cin-ix) * -1) calc(var(--cin-ib) * -1)}
}
/* "Scroll to fly through" cue, centred under the inset frame; fades once the scroll starts. */
.cinema-cue{position:absolute;left:0;right:0;bottom:calc(var(--cin-vh) * 2.5 - 8px);margin:0;text-align:center;font-family:var(--font-plex-mono);font-weight:500;font-size:12px;line-height:16px;letter-spacing:.08em;text-transform:uppercase;color:#5E5E5E}
@media ${DESKTOP_MEDIA}{
  .cinema-cue{bottom:auto;top:calc(var(--cin-screen) - var(--cin-ib) + 12px)}
}
.cinema-fade{transition:opacity 600ms var(--ease-enter),visibility 0s linear 0s}
.cinema-fade[data-on="false"]{opacity:0;visibility:hidden;transition:opacity 300ms ease-out,visibility 0s linear 300ms}
.cinema-stage-end{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:24px}
.cinema-stage-end__card{max-width:560px;text-align:center;background:rgba(14,14,14,.78);border:1px solid #2E2E2E;border-radius:2px;padding:28px 32px;transition:transform 600ms var(--ease-enter)}
.cinema-stage-end[data-on="false"] .cinema-stage-end__card{transform:translateY(8px);transition-duration:300ms}
.cinema-stage-end__pieces{margin:0;font-family:var(--font-montserrat);font-weight:500;font-size:17px;line-height:1.5;color:#F7F5EF}
.cinema-stage-end__total{margin:8px 0 0;font-family:var(--font-playfair);font-weight:600;font-size:clamp(2.75rem, 2rem + 3vw, 4.5rem);line-height:1;color:#D4AF37;font-variant-numeric:tabular-nums}
.cinema-stage-end__note{margin:12px 0 0;font-family:var(--font-plex-mono);font-weight:500;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#F7F5EF}

/* Beats: normal flow over the stage (native scroll, never scrubbed). */
.cinema-beats{position:relative;z-index:2;height:calc(var(--cin-screen) + var(--cin-travel));margin-top:calc(var(--cin-screen) * -1)}
.cinema-beat{position:absolute;left:0;right:0;top:calc(var(--beat-at) * var(--cin-travel) + var(--cin-vh) * 70);transform:translateY(-50%)}
.cinema-beat__inner{max-width:1200px;margin:0 auto;padding:0 20px}
@media (min-width:640px){.cinema-beat__inner{padding:0 32px}}
@media (min-width:1024px){.cinema-beat__inner{padding:0 48px}}
.cinema-beat__panel{max-width:520px;background:rgba(14,14,14,.78);border:1px solid #2E2E2E;border-radius:2px;padding:20px 24px}
.cinema-beat__text{margin:0;font-family:var(--font-montserrat);font-weight:500;font-size:17px;line-height:1.5;color:#F7F5EF;text-wrap:pretty}
/* Beats show only once the window is open, fade before they reach the HUD chips, and clear for the end card.
   Opacity only: the beats stay in the accessibility tree (they are the film's text alternative). */
.cinema-beats{opacity:0;transition:opacity 400ms var(--ease-enter)}
.cinema-film[data-open="true"] .cinema-beats{opacity:1}
.cinema-film[data-open="true"] .cinema-beats[data-ended="true"]{opacity:0;transition:opacity 300ms var(--ease-ui)}
.cinema-beat__inner{transition:opacity 300ms var(--ease-ui)}
.cinema-beat[data-past="true"] .cinema-beat__inner{opacity:0}
@media ${DESKTOP_MEDIA}{.cinema-beat__text{font-size:19px}}

/* Static 3-up (no JS, reduced motion, Save-Data / slow network). */
.cinema-static__label{margin:0;font-family:var(--font-plex-mono);font-weight:500;font-size:12px;line-height:1.4;letter-spacing:.08em;text-transform:uppercase;color:#5E5E5E}
.cinema-static__caption{margin-top:12px;font-family:var(--font-montserrat);font-size:15px;line-height:1.55;color:#5E5E5E}
.cinema-static__room{font-weight:600;color:#1A1A1A}
`;
