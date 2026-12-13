"use client";

import { useState } from "react";
import { MARKETING_COLORS, MARKETING_FONT } from "./tokens";
import Reveal from "./Reveal";

const SCENE_ID = "79758e9e";
const SCENE_PAGE_URL = `https://superspl.at/scene/${SCENE_ID}`;
const SCENE_EMBED_URL = `https://superspl.at/s?id=${SCENE_ID}`;

/**
 * components/marketing/LiveTourTeaser.tsx
 *
 * Real, interactive 3D flythrough -- not a mockup. Embeds "Residence" by
 * Gezin Studio (CC BY 4.0, via SuperSplat: https://superspl.at/scene/79758e9e),
 * a Gaussian-splat scene SuperSplat hosts and serves its own free public
 * viewer for, so no paid 3D pipeline or API key is needed. The iframe only
 * mounts after the visitor clicks "Start the 3D tour" so the ~30MB scene
 * isn't fetched on page load.
 */
export default function LiveTourTeaser() {
  const [started, setStarted] = useState(false);

  return (
    <section className="w-full" style={{ backgroundColor: MARKETING_COLORS.ivory }}>
      <div className="max-w-6xl mx-auto px-6 md:px-10 py-20">
        <Reveal className="max-w-2xl mb-10">
          <div className="flex flex-wrap items-center gap-3 mb-3">
            <h2 style={{ fontFamily: MARKETING_FONT.sans, fontWeight: 800, fontSize: "32px", color: MARKETING_COLORS.ink }}>
              Fly through a home before you visit
            </h2>
            <span
              className="shrink-0 text-xs font-semibold px-2 py-1"
              style={{ fontFamily: MARKETING_FONT.sans, color: MARKETING_COLORS.indigo, border: `1px solid ${MARKETING_COLORS.indigo}`, borderRadius: 2 }}
            >
              Sample data
            </span>
          </div>
          <p style={{ fontFamily: MARKETING_FONT.sans, fontSize: "15px", color: MARKETING_COLORS.inkMuted }}>
            A real 3D scene you can fly through and look around, not a photo gallery. Take off, or fly it yourself.
          </p>
        </Reveal>

        <Reveal delayMs={120}>
          <div
            className="relative w-full overflow-hidden"
            style={{ backgroundColor: MARKETING_COLORS.navy, borderRadius: 2, minHeight: "380px" }}
          >
            {started ? (
              <iframe
                title="Evalative live 3D property tour"
                src={SCENE_EMBED_URL}
                allow="fullscreen; xr-spatial-tracking"
                className="w-full"
                style={{ aspectRatio: "16 / 9", border: 0, display: "block" }}
              />
            ) : (
              <div className="flex items-center justify-center px-6" style={{ aspectRatio: "16 / 9" }}>
                <div
                  className="w-full max-w-sm text-center px-8 py-10"
                  style={{ backgroundColor: MARKETING_COLORS.cardIvory, borderRadius: 2 }}
                >
                  <h3 style={{ fontFamily: MARKETING_FONT.sans, fontWeight: 700, fontSize: "18px", color: MARKETING_COLORS.ink }}>
                    Penthouse demo tour
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed" style={{ fontFamily: MARKETING_FONT.sans, color: MARKETING_COLORS.inkMuted }}>
                    Loads a live 3D scene (about 30 MB). Best on a laptop in Chrome.
                  </p>
                  <button
                    type="button"
                    onClick={() => setStarted(true)}
                    className="mt-6 w-full py-3 text-sm font-semibold transition-colors duration-150"
                    style={{ fontFamily: MARKETING_FONT.sans, backgroundColor: MARKETING_COLORS.gold, color: MARKETING_COLORS.ink, borderRadius: 2 }}
                  >
                    Start the 3D tour
                  </button>
                </div>
              </div>
            )}
          </div>
        </Reveal>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <a
            href={SCENE_EMBED_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs underline underline-offset-2"
            style={{ fontFamily: MARKETING_FONT.sans, color: MARKETING_COLORS.inkMuted }}
          >
            Open the tour full screen
          </a>
          <a
            href={SCENE_PAGE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs"
            style={{ fontFamily: MARKETING_FONT.mono, color: MARKETING_COLORS.inkMuted }}
          >
            3D scene: Residence by Gezin Studio, CC BY 4.0, via SuperSplat
          </a>
        </div>
      </div>
    </section>
  );
}
