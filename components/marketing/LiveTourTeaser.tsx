"use client";

import { MARKETING_COLORS, MARKETING_FONT } from "./tokens";
import Reveal from "./Reveal";

/**
 * components/marketing/LiveTourTeaser.tsx
 *
 * Visual placeholder for the reference design's interactive WebGL
 * drone-flythrough tour. Building the actual 3D scene (asset authoring,
 * Three.js flythrough path, per-room pricing overlays) is a separate,
 * much larger engineering effort than restyling existing sections -- this
 * renders the reference's exact surrounding layout (heading, "Sample
 * data" badge, dark placeholder box with a centered CTA card) so the
 * section is present rather than silently dropped, with the CTA
 * disabled and labeled to make the limitation obvious rather than
 * pretending the tour is live.
 */
export default function LiveTourTeaser() {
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
            A live 3D walkthrough is in the works — this preview shows where it will live.
          </p>
        </Reveal>

        <Reveal delayMs={120}>
          <div
            className="relative w-full flex items-center justify-center px-6"
            style={{ backgroundColor: MARKETING_COLORS.navy, borderRadius: 2, minHeight: "380px" }}
          >
            <div
              className="w-full max-w-sm text-center px-8 py-10"
              style={{ backgroundColor: MARKETING_COLORS.cardIvory, borderRadius: 2 }}
            >
              <h3 style={{ fontFamily: MARKETING_FONT.sans, fontWeight: 700, fontSize: "18px", color: MARKETING_COLORS.ink }}>
                Penthouse demo tour
              </h3>
              <p className="mt-2 text-sm leading-relaxed" style={{ fontFamily: MARKETING_FONT.sans, color: MARKETING_COLORS.inkMuted }}>
                Not available yet — the flythrough scene is still in development.
              </p>
              <button
                type="button"
                disabled
                className="mt-6 w-full py-3 text-sm font-semibold cursor-not-allowed"
                style={{ fontFamily: MARKETING_FONT.sans, backgroundColor: MARKETING_COLORS.hairlineOnLight, color: MARKETING_COLORS.inkMuted, borderRadius: 2 }}
              >
                Coming soon
              </button>
            </div>

            <span
              className="absolute bottom-4 right-4 hidden sm:block text-xs"
              style={{ fontFamily: MARKETING_FONT.mono, color: "rgba(255,255,255,0.4)" }}
            >
              3D tour in development
            </span>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
