"use client";

// components/marketing/motion/useMotionOK.ts
//
// React-side view of the pre-paint motion gate (build-spec §3.2). No GSAP
// import, so components can branch on it without pulling the GSAP chunk.
//
// useMotionOK()     html.motion-ok is present (reduced motion off and the
//                   failsafe has not fired). Live: flips to false when the
//                   visitor turns reduced motion on or the failsafe fires.
// Returns false on the server and during hydration (server snapshot),
// so the server-rendered static state is what hydrates.

import { useSyncExternalStore } from "react";

const REDUCE_QUERY = "(prefers-reduced-motion: reduce)";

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

const serverFalse = () => false;

export function useMotionOK(): boolean {
  return useSyncExternalStore(subscribeMotion, readMotionOK, serverFalse);
}
