"use client";

// components/marketing/chapters/useActiveChapter.ts
//
// Shared "where am I" state for the ProgressRail and the header chapter
// label/bar (build-spec §4.1), read with useSyncExternalStore. It follows the
// page's one scroll clock (light/clock.ts) and does not depend on GSAP, so it
// works under reduced motion and after the motion failsafe.
//
// - active: the ChapterId whose section spans the middle of the viewport, or
//   null over the cover and the last page.
// - begun: more than 2% of the active chapter have passed the middle.
// - overEnd: the page's end ([data-page-end], the last page of the homepage)
//   has passed the middle of the viewport.
//
// React renders when one of the three changes, not while one scrolls. How far
// one is in the chapter goes to onChapterProgress(), which writes it straight
// to the elements that show it.
//
// It starts with the first subscriber and stops with the last. If the chapters
// mount after the first subscriber (or change), call refreshActiveChapter() to
// re-scan.

import { useSyncExternalStore } from "react";
import { onScrollFrame, remeasure, track } from "../light/clock";
import { chapterIndex, CHAPTERS, isChapterId, type ChapterId } from "./chapters";

export interface ActiveChapterState {
  active: ChapterId | null;
  begun: boolean;
  overEnd: boolean;
}

const SERVER_STATE: ActiveChapterState = Object.freeze({ active: null, begun: false, overEnd: false });
const BEGUN = 0.02;

let state: ActiveChapterState = SERVER_STATE;
/** 0 to 1 through the active chapter: the viewport's middle line between the section's top and bottom. */
let progress = 0;

const listeners = new Set<() => void>();
/** index: the active chapter's place, -1 without one, the number of chapters once the end is reached. */
type Follower = (index: number, progress: number) => void;
const followers = new Set<Follower>();

type Tracked = ReturnType<typeof track>;
let chapters: { id: ChapterId; place: Tracked }[] = [];
let end: Tracked | null = null;
let stopClock: (() => void) | null = null;

function place(): [number, number] {
  return [state.overEnd ? CHAPTERS.length : state.active ? chapterIndex(state.active) : -1, progress];
}

function scan() {
  release();
  chapters = Array.from(document.querySelectorAll<HTMLElement>("[data-chapter]")).flatMap((el) =>
    isChapterId(el.id) ? [{ id: el.id, place: track(el) }] : [],
  );
  const last = document.querySelector("[data-page-end]");
  end = last ? track(last) : null;
}

function release() {
  chapters.forEach((c) => c.place.release());
  end?.release();
  chapters = [];
  end = null;
}

function start() {
  if (stopClock || typeof window === "undefined" || typeof ResizeObserver === "undefined") return;
  scan();
  stopClock = onScrollFrame(({ y, vh }) => {
    const middle = y + vh / 2;
    // At an exact boundary two sections touch the line: the later one in page order.
    let at: (typeof chapters)[number] | null = null;
    for (const c of chapters) if (c.place.box.height > 0 && c.place.box.top <= middle && middle <= c.place.box.top + c.place.box.height) at = c;
    const p = at ? Math.round(((middle - at.place.box.top) / at.place.box.height) * 1000) / 1000 : 0;
    const next: ActiveChapterState = { active: at?.id ?? null, begun: p > BEGUN, overEnd: Boolean(end && end.box.top <= middle) };
    const turned = next.active !== state.active || next.begun !== state.begun || next.overEnd !== state.overEnd;
    if (!turned && p === progress) return;
    return () => {
      progress = p;
      if (turned) {
        state = next;
        listeners.forEach((l) => l());
      }
      followers.forEach((f) => f(...place()));
    };
  });
}

function stop() {
  stopClock?.();
  stopClock = null;
  release();
  state = SERVER_STATE;
  progress = 0;
}

function join<T>(set: Set<T>, member: T): () => void {
  set.add(member);
  start();
  return () => {
    set.delete(member);
    if (!listeners.size && !followers.size) stop();
  };
}

const subscribe = (listener: () => void) => join(listeners, listener);
const getSnapshot = () => state;
const getServerSnapshot = () => SERVER_STATE;

/** Re-scan [data-chapter] sections (call if chapters mount after the first subscriber). */
export function refreshActiveChapter() {
  if (!stopClock) return;
  scan();
  remeasure();
}

/** Outside React, in every frame in which it changes (and once at the start). */
export function onChapterProgress(follower: Follower): () => void {
  const leave = join(followers, follower);
  follower(...place());
  return leave;
}

/**
 * Fills one line per chapter: whole before the active one, empty after it.
 * Straight to the elements, only where something changes, and only while
 * `query` matches: the rail and the bar are never on the screen together.
 */
export function followChapters(lines: (HTMLElement | null)[], query: MediaQueryList): () => void {
  const last: number[] = [];
  let leave: (() => void) | null = null;
  const fill: Follower = (index, p) =>
    lines.forEach((el, i) => {
      const to = i < index ? 1 : i === index ? p : 0;
      if (!el || last[i] === to) return;
      last[i] = to;
      el.style.transform = `scaleX(${to})`;
    });
  const turn = () => {
    if (query.matches && !leave) leave = onChapterProgress(fill);
    if (!query.matches) {
      leave?.();
      leave = null;
    }
  };
  turn();
  query.addEventListener("change", turn);
  return () => {
    query.removeEventListener("change", turn);
    leave?.();
  };
}

/** { active, begun, overEnd }. */
export function useActiveChapter(): ActiveChapterState {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/** Only the active ChapterId (or null). */
export function useActiveChapterId(): ChapterId | null {
  return useSyncExternalStore(
    subscribe,
    () => state.active,
    () => null,
  );
}

/** Only whether the page's end is reached. */
export function useOverEnd(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => state.overEnd,
    () => false,
  );
}
