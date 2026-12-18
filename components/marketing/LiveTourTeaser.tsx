"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { MARKETING_COLORS as C, MARKETING_FONT as F } from "./tokens";
import Reveal from "./Reveal";
import { Eyebrow, Lede, SectionTitle, StatusTag, buttonProps } from "./ui";

const SCENE_ID = "79758e9e";
const SCENE_TITLE = "Residence by Gezin Studio";
const SCENE_PAGE_URL = `https://superspl.at/scene/${SCENE_ID}`;
const SCENE_EMBED_URL = `https://superspl.at/s?id=${SCENE_ID}`;

// Stills from the /tours demo. Each caption is the scan's own title on
// SuperSplat (CC BY 4.0); the creators are credited and linked below the
// strip. No bedroom counts or other listing facts: the listings are made up.
const TOURS = [
  { img: "/tours-preview/ranch.jpg", title: "NJ Ranch Home", creator: "luxury_scans", url: "https://superspl.at/scene/3f89bbd3" },
  { img: "/tours-preview/villa-pool.jpg", title: "Luxury Villa Interior", creator: "havuzsalim", url: "https://superspl.at/scene/e47d3c98" },
  { img: "/tours-preview/library.jpg", title: "The Grange Library", creator: "artfletch", url: "https://superspl.at/scene/ef1dc612" },
];

// Hover zoom on the stills only where a real pointer can hover.
const STILL_HOVER =
  "transition-transform duration-[400ms] ease-out motion-reduce:transition-none [@media(hover:hover)_and_(pointer:fine)]:group-hover:scale-[1.02]";

type NetworkInformationLike = { saveData?: boolean; effectiveType?: string };

/**
 * components/marketing/LiveTourTeaser.tsx
 *
 * Showcase directly under the hero: the drone home-tour demo, a side
 * project. Ivory section with an ink media frame, so the hero stays the
 * only dark band before the independence statement (design brief §2.2).
 *
 * The scans are 3D captures by independent creators (CC BY 4.0); the
 * listings and the furniture prices are made up for the demo, and the
 * section says so up front. The SuperSplat viewer (about 30 MB) mounts
 * only after a click and unmounts again with "Close 3D scan". On a
 * data-saver or 2g/3g connection the first tap asks for confirmation.
 */
export default function LiveTourTeaser() {
  const [started, setStarted] = useState(false);
  const [slowConnection, setSlowConnection] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const posterRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  // Where focus should land after the next mount/unmount of the viewer.
  const focusAfter = useRef<"close" | "poster" | null>(null);

  useEffect(() => {
    // Progressive hint only: the Network Information API is not everywhere.
    const conn = (navigator as Navigator & { connection?: NetworkInformationLike }).connection;
    if (conn && (conn.saveData || conn.effectiveType === "2g" || conn.effectiveType === "slow-2g" || conn.effectiveType === "3g")) {
      setSlowConnection(true);
    }
  }, []);

  useEffect(() => {
    if (focusAfter.current === "close" && started) closeRef.current?.focus();
    if (focusAfter.current === "poster" && !started) posterRef.current?.focus();
    focusAfter.current = null;
  }, [started]);

  const load = (moveFocus: boolean) => {
    if (slowConnection && !confirming) {
      setConfirming(true);
      return;
    }
    if (moveFocus) focusAfter.current = "close";
    setConfirming(false);
    setStarted(true);
  };

  const close = (moveFocus: boolean) => {
    if (moveFocus) focusAfter.current = "poster";
    setStarted(false);
  };

  const loadLabel = confirming ? "Tap again to load (about 30 MB)" : slowConnection ? "Load 3D scan (about 30 MB)" : "Load 3D scan";

  return (
    <section id="tours" aria-labelledby="tours-title" className="w-full" style={{ backgroundColor: C.ivory }}>
      <div className="mx-auto grid w-full max-w-[1200px] gap-y-8 px-5 py-[72px] sm:px-8 md:py-24 lg:grid-cols-12 lg:grid-rows-[auto_auto_1fr_auto] lg:gap-x-12 lg:px-12 xl:py-32">
        {/* Text: left 5 columns on desktop. */}
        <Reveal className="lg:col-span-5 lg:col-start-1 lg:row-start-1">
          <Eyebrow>Drone home tours · a side project demo</Eyebrow>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <StatusTag tone="demo">Demo listings</StatusTag>
            <StatusTag tone="demo">Demo prices</StatusTag>
          </div>
          <SectionTitle id="tours-title" className="mt-5">
            Fly through a home and watch the furniture get priced.
          </SectionTitle>
          <Lede className="mt-5 max-w-[520px]">
            A virtual drone camera glides through 3D scans made by independent creators and pins a demo price on each
            piece of furniture we tagged by hand, with a running total. The listings and prices are made up for the demo.
          </Lede>
        </Reveal>

        {/* Media: poster frame and strip, right 7 columns on desktop. */}
        <Reveal delayMs={120} className="min-w-0 lg:col-span-7 lg:col-start-6 lg:row-span-3 lg:row-start-1">
          <figure className="m-0">
            <div
              className="mk-focus-dark relative w-full overflow-hidden"
              style={{ aspectRatio: "16 / 9", borderRadius: 2, backgroundColor: C.ink, border: `1px solid ${C.ink}` }}
            >
              {started ? (
                <>
                  <iframe title={`3D scan: ${SCENE_TITLE}`} src={SCENE_EMBED_URL} allow="fullscreen" className="absolute inset-0 h-full w-full" style={{ border: 0 }} />
                  <button
                    ref={closeRef}
                    type="button"
                    onClick={() => close(true)}
                    className="mk-press absolute right-2 top-2 inline-flex min-h-[44px] items-center gap-2 px-4 focus-visible:outline-offset-[-4px] sm:right-3 sm:top-3"
                    style={{ backgroundColor: C.ink, color: C.onDark, border: "1px solid rgba(247,245,239,0.45)", borderRadius: 2, fontFamily: F.sans, fontSize: "14px", fontWeight: 600 }}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" aria-hidden="true">
                      <path d="M6 6l12 12M18 6L6 18" />
                    </svg>
                    Close 3D scan
                  </button>
                </>
              ) : (
                <button
                  ref={posterRef}
                  type="button"
                  onClick={() => load(true)}
                  className="group absolute inset-0 h-full w-full focus-visible:outline-offset-[-4px]"
                  aria-label={confirming ? `Tap again to load the 3D scan: ${SCENE_TITLE}, about 30 MB` : `Load the 3D scan: ${SCENE_TITLE}, about 30 MB`}
                >
                  <Image src="/tours-preview/penthouse.jpg" alt="" fill sizes="(min-width: 1024px) 55vw, 100vw" className={`object-cover ${STILL_HOVER}`} />
                  <span className="absolute inset-0 flex items-center justify-center p-4">
                    <span
                      className="mk-press inline-flex min-h-[48px] items-center gap-2.5 px-5"
                      style={{ backgroundColor: C.gold, color: C.ink, borderRadius: 999, fontFamily: F.sans, fontSize: "15px", fontWeight: 600, boxShadow: "0 12px 32px -12px rgba(0,0,0,0.6)" }}
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill={C.ink} aria-hidden="true">
                        <path d="M8 5v14l11-7z" />
                      </svg>
                      {loadLabel}
                    </span>
                  </span>
                </button>
              )}
            </div>
            {/* Caption sits under the frame so it never collides with the load button on a phone. */}
            <figcaption className="mt-3 text-[13px] leading-relaxed" style={{ fontFamily: F.sans, color: C.inkMuted }}>
              <span style={{ color: C.ink, fontWeight: 600 }}>{SCENE_TITLE}</span> · 3D scan, CC BY 4.0 · about 30 MB, Wi-Fi recommended
            </figcaption>
          </figure>

          {/* Mobile: a horizontally snapping row with the next still peeking. From 640px: three columns. */}
          <ul
            className="-mx-5 mt-8 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 pb-2 sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-5 sm:overflow-visible sm:px-0 sm:pb-0"
            aria-label="More scans in the tours demo"
          >
            {TOURS.map((t) => (
              <li key={t.title} className="w-[72%] shrink-0 snap-start sm:w-auto">
                <a href="/tours" className="group block">
                  <span className="relative block overflow-hidden" style={{ aspectRatio: "16 / 9", borderRadius: 2, backgroundColor: C.ink }}>
                    <Image src={t.img} alt="" fill sizes="(min-width: 1024px) 20vw, (min-width: 640px) 33vw, 72vw" className={`object-cover ${STILL_HOVER}`} />
                  </span>
                  <span className="mt-2.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
                    <span style={{ fontFamily: F.sans, fontSize: "15px", fontWeight: 600, color: C.ink }}>{t.title}</span>
                    <StatusTag tone="demo">Demo listing</StatusTag>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </Reveal>

        {/* Buttons: under the text on desktop, after the strip on mobile. */}
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap lg:col-span-5 lg:col-start-1 lg:row-start-2 lg:self-start">
          <a href="/tours" {...buttonProps("ink", "w-full sm:w-auto")}>
            Open the tours demo
            <span aria-hidden="true">→</span>
          </a>
          <button type="button" onClick={() => (started ? close(false) : load(false))} {...buttonProps("outlineLight", "w-full sm:w-auto")}>
            {started ? "Close 3D scan" : confirming ? "Tap again to load (about 30 MB)" : "Load the 3D scan here"}
          </button>
        </div>

        <p className="max-w-4xl text-[12px] leading-relaxed lg:col-span-12 lg:row-start-4" style={{ fontFamily: F.mono, color: C.inkMuted }}>
          3D scenes via SuperSplat, CC BY 4.0:{" "}
          <a href={SCENE_PAGE_URL} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
            {SCENE_TITLE}
          </a>
          {TOURS.map((t) => (
            <span key={t.url}>
              ,{" "}
              <a href={t.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
                {t.title} by {t.creator}
              </a>
            </span>
          ))}{" "}
          and others. Tour listings and prices are made up for the demo; they are not valuations.
        </p>
      </div>
    </section>
  );
}
