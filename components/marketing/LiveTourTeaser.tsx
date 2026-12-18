"use client";

import { useState } from "react";
import Image from "next/image";
import { MARKETING_COLORS as C, MARKETING_FONT as F } from "./tokens";
import Reveal from "./Reveal";
import { Eyebrow, Lede, SectionTitle, StatusTag, buttonProps } from "./ui";

const SCENE_ID = "79758e9e";
const SCENE_PAGE_URL = `https://superspl.at/scene/${SCENE_ID}`;
const SCENE_EMBED_URL = `https://superspl.at/s?id=${SCENE_ID}`;

// Stills from the /tours demo. Each 3D scene is by its creator on
// SuperSplat, CC BY 4.0; the credit is shown under the strip.
const TOURS = [
  { img: "/tours-preview/ranch.jpg", name: "NJ Ranch Home", detail: "Single-storey ranch · 3 bed", credit: "NJ Ranch Home by luxury_scans" },
  { img: "/tours-preview/villa-pool.jpg", name: "Mediterranean Villa", detail: "Indoor pool & spa · 4 bed", credit: "Luxury Villa Interior by havuzsalim" },
  { img: "/tours-preview/library.jpg", name: "Victorian Gothic Villa", detail: "Panelled library · 4 bed", credit: "The Grange Library by artfletch" },
];

/**
 * components/marketing/LiveTourTeaser.tsx
 *
 * Showcase directly under the hero: the drone home-tour demo. The scans
 * are 3D captures by independent creators (CC BY 4.0); the prices are demo figures, and the section says
 * so up front. The live SuperSplat viewer only mounts after a click, so
 * its ~30 MB scene is never fetched on page load.
 */
export default function LiveTourTeaser() {
  const [started, setStarted] = useState(false);

  return (
    <section id="tours" aria-labelledby="tours-title" className="mk-focus-dark w-full" style={{ backgroundColor: C.navy }}>
      <div className="mx-auto w-full max-w-7xl px-5 pb-20 pt-16 sm:px-8 sm:pb-28 sm:pt-24 lg:px-12">
        <div className="grid items-end gap-10 lg:grid-cols-[1fr_1.25fr] lg:gap-16">
          <Reveal>
            <div className="flex flex-wrap items-center gap-3">
              <Eyebrow onDark>Drone home tours</Eyebrow>
              <StatusTag tone="demo" onDark />
            </div>
            <SectionTitle id="tours-title" onDark className="mt-5">
              Fly through a home and watch what&apos;s inside get priced.
            </SectionTitle>
            <Lede onDark className="mt-5 max-w-[520px]">
              A virtual drone camera glides through a 3D scan of a real home, pins a price on each piece of furniture
              and keeps a running total. The scans are by independent creators; every price in the tour is a demo figure.
            </Lede>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href="/tours" {...buttonProps("gold")}>
                Open the home tours
                <span aria-hidden="true">→</span>
              </a>
              <button type="button" onClick={() => setStarted(true)} {...buttonProps("outlineDark")}>
                Explore a 3D scan here
              </button>
            </div>
          </Reveal>

          <Reveal delayMs={120}>
            <div className="relative w-full overflow-hidden" style={{ aspectRatio: "16 / 9", borderRadius: 2, backgroundColor: "#0E0E0E", boxShadow: "0 40px 80px -40px rgba(0,0,0,0.9)" }}>
              {started ? (
                <iframe
                  title="3D scan: Residence by Gezin Studio"
                  src={SCENE_EMBED_URL}
                  allow="fullscreen; xr-spatial-tracking"
                  className="absolute inset-0 h-full w-full"
                  style={{ border: 0 }}
                />
              ) : (
                <button
                  type="button"
                  onClick={() => setStarted(true)}
                  className="group absolute inset-0 h-full w-full text-left"
                  aria-label="Load the live 3D scan (about 30 MB)"
                >
                  <Image src="/tours-preview/penthouse.jpg" alt="" fill sizes="(min-width: 1024px) 55vw, 100vw" className="object-cover transition-transform duration-[1200ms] ease-out group-hover:scale-[1.03]" />
                  <span className="absolute inset-0" style={{ background: "linear-gradient(180deg, rgba(14,14,14,0) 30%, rgba(14,14,14,0.88) 100%)" }} />
                  <span className="absolute bottom-0 left-0 right-0 flex items-end justify-between gap-4 p-5 sm:p-7">
                    <span>
                      <span className="block" style={{ fontFamily: F.display, fontSize: "22px", fontWeight: 600, color: C.onDark }}>
                        Skyline Penthouse
                      </span>
                      <span className="mt-1 hidden sm:block" style={{ fontFamily: F.sans, fontSize: "13px", color: C.onDarkMuted }}>
                        Live 3D scan · about 30 MB · best on a laptop
                      </span>
                    </span>
                    <span
                      className="mk-press flex h-14 w-14 shrink-0 items-center justify-center rounded-full transition-transform duration-200 group-hover:scale-105"
                      style={{ backgroundColor: C.gold }}
                      aria-hidden="true"
                    >
                      <svg width="18" height="18" viewBox="0 0 24 24" fill={C.ink}>
                        <path d="M8 5v14l11-7z" />
                      </svg>
                    </span>
                  </span>
                </button>
              )}
            </div>
          </Reveal>
        </div>

        <ul className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-6">
          {TOURS.map((t, i) => (
            <Reveal as="li" key={t.name} delayMs={i * 80}>
              <a href="/tours" className="group block" aria-label={`${t.name}, demo tour`}>
                <span className="relative block overflow-hidden" style={{ aspectRatio: "16 / 9", borderRadius: 2 }}>
                  <Image src={t.img} alt="" fill sizes="(min-width: 640px) 33vw, 100vw" className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]" />
                </span>
                <span className="mt-3 flex items-baseline justify-between gap-3">
                  <span style={{ fontFamily: F.sans, fontSize: "15px", fontWeight: 600, color: C.onDark }}>{t.name}</span>
                  <span style={{ fontFamily: F.mono, fontSize: "12px", color: C.onDarkMuted }}>{t.detail}</span>
                </span>
              </a>
            </Reveal>
          ))}
        </ul>

        <p className="mt-8 max-w-4xl text-[12px] leading-relaxed" style={{ fontFamily: F.mono, color: "#8C8C8C" }}>
          3D scenes via SuperSplat, CC BY 4.0:{" "}
          <a href={SCENE_PAGE_URL} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
            Residence by Gezin Studio
          </a>
          , {TOURS.map((t) => t.credit).join(", ")} and others. Tour prices are illustrative demo figures, not valuations.
        </p>
      </div>
    </section>
  );
}
