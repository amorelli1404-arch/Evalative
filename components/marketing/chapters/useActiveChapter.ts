"use client";

// components/marketing/chapters/useActiveChapter.ts
//
// Shared "where am I" state for the ProgressRail and the header chapter
// label/bar (build-spec §4.1). A tiny external store read with
// useSyncExternalStore: it does not depend on GSAP, so it works under
// reduced motion and after the motion failsafe.
//
// - active: the ChapterId whose section spans the middle of the viewport
//   (IntersectionObserver over [data-chapter] with rootMargin
//   "-50% 0px -50% 0px"), or null over the cover and the footer.
// - progress: 0–1 through the active chapter (the viewport's middle line
//   between the section's top and bottom). One passive scroll listener,
//   throttled to one rAF.
// - overFooter: the site footer (<footer>, or [data-site-footer]) is in
//   the viewport.
//
// Observers start with the first subscriber and stop with the last. If the
// chapters mount after the first subscriber (or change), call
// refreshActiveChapter() to re-scan.

import { useSyncExternalStore } from "react";
import { isChapterId, type ChapterId } from "./chapters";

export interface ActiveChapterState {
  active: ChapterId | null;
  progress: number;
  overFooter: boolean;
}

const SERVER_STATE: ActiveChapterState = Object.freeze({ active: null, progress: 0, overFooter: false });

let state: ActiveChapterState = SERVER_STATE;
const listeners = new Set<() => void>();

let chapterIO: IntersectionObserver | null = null;
let footerIO: IntersectionObserver | null = null;
let rafId = 0;
let started = false;
const intersecting = new Set<ChapterId>();
let chapterEls: HTMLElement[] = [];

function emit(next: Partial<ActiveChapterState>) {
  const merged = { ...state, ...next };
  if (merged.active === state.active && merged.progress === state.progress && merged.overFooter === state.overFooter) return;
  state = merged;
  listeners.forEach((l) => l());
}

function computeProgress(active: ChapterId | null): number {
  if (!active) return 0;
  const el = chapterEls.find((c) => c.id === active);
  if (!el) return 0;
  const rect = el.getBoundingClientRect();
  if (rect.height <= 0) return 0;
  const p = (window.innerHeight / 2 - rect.top) / rect.height;
  // Round to 1/1000 so tiny scroll jitter doesn't re-render subscribers.
  return Math.round(Math.min(1, Math.max(0, p)) * 1000) / 1000;
}

function pickActive(): ChapterId | null {
  if (intersecting.size === 0) return null;
  if (intersecting.size === 1) return intersecting.values().next().value ?? null;
  // At an exact boundary two sections can touch the line: take the later one in page order.
  const mid = window.innerHeight / 2;
  let pick: ChapterId | null = null;
  for (const el of chapterEls) {
    if (!isChapterId(el.id) || !intersecting.has(el.id)) continue;
    if (el.getBoundingClientRect().top <= mid) pick = el.id;
  }
  return pick ?? intersecting.values().next().value ?? null;
}

function onScrollFrame() {
  rafId = 0;
  emit({ progress: computeProgress(state.active) });
}

function onScroll() {
  if (!rafId) rafId = window.requestAnimationFrame(onScrollFrame);
}

function scan() {
  chapterIO?.disconnect();
  footerIO?.disconnect();
  intersecting.clear();

  chapterEls = Array.from(document.querySelectorAll<HTMLElement>("[data-chapter]")).filter((el) => isChapterId(el.id));
  chapterIO = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const id = (entry.target as HTMLElement).id;
        if (!isChapterId(id)) continue;
        if (entry.isIntersecting) intersecting.add(id);
        else intersecting.delete(id);
      }
      const active = pickActive();
      emit({ active, progress: computeProgress(active) });
    },
    { rootMargin: "-50% 0px -50% 0px", threshold: 0 },
  );
  chapterEls.forEach((el) => chapterIO!.observe(el));

  const footer = document.querySelector<HTMLElement>("[data-site-footer]") ?? document.querySelector<HTMLElement>("footer");
  if (footer) {
    footerIO = new IntersectionObserver((entries) => {
      const entry = entries[entries.length - 1];
      if (entry) emit({ overFooter: entry.isIntersecting });
    });
    footerIO.observe(footer);
  } else {
    emit({ overFooter: false });
  }
}

function start() {
  if (started || typeof window === "undefined" || typeof IntersectionObserver === "undefined") return;
  started = true;
  scan();
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll, { passive: true });
}

function stop() {
  if (!started) return;
  started = false;
  chapterIO?.disconnect();
  footerIO?.disconnect();
  chapterIO = footerIO = null;
  intersecting.clear();
  chapterEls = [];
  window.removeEventListener("scroll", onScroll);
  window.removeEventListener("resize", onScroll);
  if (rafId) window.cancelAnimationFrame(rafId);
  rafId = 0;
  state = SERVER_STATE;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  start();
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) stop();
  };
}

const getSnapshot = () => state;
const getServerSnapshot = () => SERVER_STATE;

/** Re-scan [data-chapter] sections (call if chapters mount after the first subscriber). */
export function refreshActiveChapter() {
  if (started) scan();
}

/** Current state outside React (event handlers). */
export function getActiveChapterState(): ActiveChapterState {
  return state;
}

/** { active, progress, overFooter }. Re-renders on every progress change (about once per frame while scrolling). */
export function useActiveChapter(): ActiveChapterState {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/** Only the active ChapterId (or null). Re-renders only when the chapter changes. */
export function useActiveChapterId(): ChapterId | null {
  return useSyncExternalStore(
    subscribe,
    () => state.active,
    () => null,
  );
}

/** Only whether the footer is in view. */
export function useOverFooter(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => state.overFooter,
    () => false,
  );
}
