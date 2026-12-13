"use client";

import { MARKETING_FONT } from "./tokens";
import PhotoCarousel, { type CarouselSlide } from "./PhotoCarousel";
import Reveal from "./Reveal";

const SLIDES: CarouselSlide[] = [
  // Photo credit: Jakub Żerdzicki on Unsplash
  { url: "https://images.unsplash.com/photo-1733244766159-f58f4184fd38?auto=format&fit=crop&w=1800&q=80", alt: "Handing over the keys to a new home" },
  // Photo credit: John Fornander (@johnfo) on Unsplash
  { url: "https://images.unsplash.com/photo-1613977257363-707ba9348227?auto=format&fit=crop&w=1800&q=80", alt: "A modern home with a swimming pool" },
];

export default function FoundingOffer({ onSeePricing }: { onSeePricing: () => void }) {
  return (
    <PhotoCarousel slides={SLIDES} minHeight="380px" overlayStrength="dark" slideDurationMs={7000}>
      <div className="max-w-xl mx-auto px-6 py-16 flex flex-col items-center text-center">
        <Reveal>
          <span
            className="text-xs uppercase tracking-wide px-3 py-1 rounded-none mb-4 inline-block"
            style={{ backgroundColor: "rgba(245,244,239,0.15)", color: "#F5F4EF", fontFamily: MARKETING_FONT.mono }}
          >
            Founding member pricing
          </span>
        </Reveal>
        <Reveal delayMs={120}>
          <h2
            className="text-2xl sm:text-3xl leading-tight"
            style={{ fontFamily: MARKETING_FONT.sans, fontWeight: 600, color: "#F5F4EF" }}
          >
            We're opening this up before the public launch
          </h2>
        </Reveal>
        <Reveal delayMs={220}>
          <p className="mt-4 text-base leading-relaxed" style={{ fontFamily: MARKETING_FONT.sans, color: "#E4E2D8" }}>
            Join now as a founding member and your rate is locked in for as long as you stay subscribed —
            even after prices go up for everyone else. This is the earliest and least expensive this
            product will ever be.
          </p>
        </Reveal>
        <Reveal delayMs={340}>
          <button
            onClick={onSeePricing}
            className="mt-7 px-7 py-3 rounded-none text-sm font-medium transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_28px_rgba(0,0,0,0.3)] active:translate-y-0"
            style={{ backgroundColor: "#F5F4EF", color: "#1C1F1D", fontFamily: MARKETING_FONT.sans }}
          >
            See founding member pricing
          </button>
        </Reveal>
      </div>
    </PhotoCarousel>
  );
}
