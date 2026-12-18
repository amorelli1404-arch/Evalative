"use client";

import { MARKETING_COLORS, MARKETING_FONT } from "./tokens";
import PhotoCarousel, { type CarouselSlide } from "./PhotoCarousel";
import Reveal from "./Reveal";
import { useScrollReveal } from "./useScrollReveal";

/**
 * components/marketing/NearbyMatchFeature.tsx
 *
 * Showcase section for "Nearby Match" -- a Max-tier-exclusive feature
 * concept: surfacing comparable nearby properties (for sale or rent) that
 * match what the user is actually looking for, alongside their
 * evaluation. This is a MARKETING PREVIEW of the feature, not a wired-up
 * implementation -- no listings data source (MLS, Zillow-equivalent feed)
 * has been integrated in the backend yet. The three feature bullets below
 * describe the intended behavior; building it for real requires sourcing
 * an actual listings API, which is a separate, larger integration.
 */

const SLIDES: CarouselSlide[] = [
  // Photo credit: SnapSaga (@catauggie) on Unsplash
  { url: "https://images.unsplash.com/photo-1714199523604-f4f01ae8e0ec?auto=format&fit=crop&w=1800&q=80", alt: "A tree-lined residential street" },
  // Photo credit: Haberdoedas on Unsplash
  { url: "https://images.unsplash.com/photo-1755103114153-eb0a66e3725a?auto=format&fit=crop&w=1800&q=80", alt: "A modern apartment building" },
];

const FEATURES = [
  "See homes and apartments near you that match your budget and criteria",
  "Compare your property's value against similar nearby listings",
  "Get notified when a strong match appears in your area",
];

export default function NearbyMatchFeature({ onSeePricing }: { onSeePricing: () => void }) {
  // The feature bullets are an <ul>/<li> list, so they can't each be
  // wrapped in Reveal's own <div> without breaking list semantics --
  // apply the same reveal classes directly to each <li>, staggered by
  // index, driven by one shared observer on the list.
  const { ref: listRef, isRevealed: listRevealed } = useScrollReveal<HTMLUListElement>();

  return (
    <section className="w-full" style={{ backgroundColor: MARKETING_COLORS.ivory }}>
      <div className="max-w-5xl mx-auto px-6 md:px-10 py-16 grid md:grid-cols-2 gap-10 items-center">
        <div>
          <Reveal>
            <span
              className="text-xs font-semibold inline-block mb-4 px-2 py-1"
              style={{ backgroundColor: MARKETING_COLORS.indigoSoft, color: MARKETING_COLORS.indigo, fontFamily: MARKETING_FONT.sans, borderRadius: 2 }}
            >
              Max exclusive
            </span>
          </Reveal>
          <Reveal delayMs={100}>
            <h2
              className="text-2xl sm:text-3xl leading-tight mb-4"
              style={{ fontFamily: MARKETING_FONT.sans, fontWeight: 800, color: MARKETING_COLORS.ink }}
            >
              Nearby match, in Max
            </h2>
          </Reveal>
          <Reveal delayMs={180}>
            <p className="text-base leading-relaxed mb-6" style={{ fontFamily: MARKETING_FONT.sans, color: MARKETING_COLORS.inkMuted }}>
              See what else is out there. Nearby Match surfaces homes and apartments close to you that fit
              what you&apos;re actually looking for — so a sell, rent, or buy decision is never made in a vacuum.
            </p>
          </Reveal>
          <ul ref={listRef} className="flex flex-col gap-3 mb-6">
            {FEATURES.map((feature, i) => (
              <li
                key={feature}
                className={`reveal reveal--rise flex items-start gap-2 text-sm${listRevealed ? " reveal--visible" : ""}`}
                style={{
                  fontFamily: MARKETING_FONT.sans,
                  color: MARKETING_COLORS.ink,
                  transitionDelay: listRevealed ? `${260 + i * 90}ms` : "0ms",
                }}
              >
                <span style={{ color: MARKETING_COLORS.indigo }}>+</span>
                {feature}
              </li>
            ))}
          </ul>
          <Reveal delayMs={560}>
            <button
              onClick={onSeePricing}
              className="px-6 py-3 text-sm font-semibold transition-colors duration-150"
              style={{ backgroundColor: MARKETING_COLORS.navy, color: MARKETING_COLORS.cardIvory, fontFamily: MARKETING_FONT.sans, borderRadius: 2 }}
            >
              Founding member pricing
            </button>
          </Reveal>
        </div>

        <Reveal delayMs={160} className="group">
          <div className="overflow-hidden" style={{ borderRadius: 2 }}>
            <PhotoCarousel
              slides={SLIDES}
              minHeight="360px"
              overlayStrength="light"
              slideDurationMs={5000}
              parallaxAmplitude={12}
              sizes="(min-width: 768px) 50vw, 100vw"
            >
              <div />
            </PhotoCarousel>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
