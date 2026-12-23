"use client";

// components/marketing/motion/useMotionOK.ts
//
// React-side view of the pre-paint motion gate (build-spec §3.2). No GSAP
// import, so components can branch on it without pulling the GSAP chunk.
//
// useMotionOK()     html.motion-ok is present (reduced motion off and the
//                   failsafe has not fired). Live: flips to false when the
//                   visitor turns reduced motion on or the failsafe fires.
// useHeavyMediaOK() useMotionOK() plus the heavy-media gate for the tour
//                   film (build-spec §2.5): no Save-Data, effectiveType not
//                   slow-2g / 2g / 3g, and IntersectionObserver, fetch and
//                   URL.createObjectURL available.
//
// Both return false on the server and during hydration (server snapshot),
// so the server-rendered static state is what hydrates.

import { useSyncExternalStore } from "react";

const REDUCE_QUERY = "(prefers-reduced-motion: reduce)";

type NetworkInformationLike = EventTarget & { saveData?: boolean; effectiveType?: string };

function getConnection(): NetworkInformationLike | undefined {
  if (typeof navigator === "undefined") return undefined;
  return (navigator as Navigator & { connection?: NetworkInformationLike }).connection;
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

function subscribeMotion(cb: () => void): () => void {
  const mq = window.matchMedia(REDUCE_QUERY);
  const offMedia = onMediaChange(mq, cb);
  const mo = new MutationObserver(cb);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => {
    offMedia();
    mo.disconnect();
  };
}

function readMotionOK(): boolean {
  return document.documentElement.classList.contains("motion-ok") && !window.matchMedia(REDUCE_QUERY).matches;
}

function subscribeHeavy(cb: () => void): () => void {
  const offMotion = subscribeMotion(cb);
  const conn = getConnection();
  conn?.addEventListener?.("change", cb);
  return () => {
    offMotion();
    conn?.removeEventListener?.("change", cb);
  };
}

const SLOW_NETWORKS = ["slow-2g", "2g", "3g"];

/** The heavy-media gate without the motion part (exported for tests and the tour loader). */
export function heavyMediaAllowed(): boolean {
  if (typeof window === "undefined") return false;
  const conn = getConnection();
  if (conn?.saveData) return false;
  if (conn?.effectiveType && SLOW_NETWORKS.includes(conn.effectiveType)) return false;
  return (
    "IntersectionObserver" in window &&
    typeof window.fetch === "function" &&
    typeof URL !== "undefined" &&
    typeof URL.createObjectURL === "function"
  );
}

function readHeavyOK(): boolean {
  return readMotionOK() && heavyMediaAllowed();
}

const serverFalse = () => false;

export function useMotionOK(): boolean {
  return useSyncExternalStore(subscribeMotion, readMotionOK, serverFalse);
}

export function useHeavyMediaOK(): boolean {
  return useSyncExternalStore(subscribeHeavy, readHeavyOK, serverFalse);
}
