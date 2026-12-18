"use client";

import { MARKETING_COLORS as C, MARKETING_FONT as F } from "./tokens";
import PhotoCarousel, { type CarouselSlide } from "./PhotoCarousel";
import Reveal from "./Reveal";
import WaitlistForm from "./WaitlistForm";
import { Eyebrow } from "./ui";

const SLIDES: CarouselSlide[] = [
  // Photo credit: Jakub Żerdzicki on Unsplash
  { url: "https://images.unsplash.com/photo-1733244766159-f58f4184fd38?auto=format&fit=crop&w=1800&q=80", alt: "Handing over the keys to a new home" },
  // Photo credit: John Fornander (@johnfo) on Unsplash
  { url: "https://images.unsplash.com/photo-1613977257363-707ba9348227?auto=format&fit=crop&w=1800&q=80", alt: "A modern home with a swimming pool" },
];

/**
 * components/marketing/FoundingOffer.tsx
 *
 * Founding members: the waitlist for the paid plans. Nothing is charged
 * and no price is promised beyond what the founder has committed to.
 */
export default function FoundingOffer({ onSeePricing }: { onSeePricing: () => void }) {
  return (
    <PhotoCarousel slides={SLIDES} minHeight="520px" overlayStrength="dark" slideDurationMs={7000}>
      <div className="mk-focus-dark mx-auto flex w-full max-w-3xl flex-col items-center px-5 py-24 text-center sm:px-8">
        <Reveal>
          <Eyebrow onDark>Founding members</Eyebrow>
        </Reveal>
        <Reveal delayMs={100}>
          <h2 className="mt-6" style={{ fontFamily: F.display, fontWeight: 600, fontSize: "clamp(2rem, 1.3rem + 2.6vw, 3.4rem)", lineHeight: 1.08, color: C.onDark, textWrap: "balance" }}>
            Be first in line when the paid plans open.
          </h2>
        </Reveal>
        <Reveal delayMs={180}>
          <p className="mx-auto mt-5 max-w-[560px]" style={{ fontFamily: F.sans, fontSize: "17px", lineHeight: 1.65, color: "rgba(247,245,239,0.82)" }}>
            Pro and Max open after live data and payments are in place. Early members get founding-member pricing when they
            do. Nothing is charged today.
          </p>
        </Reveal>
        <Reveal delayMs={260} className="mt-8 w-full max-w-[520px]">
          <WaitlistForm plan="general" onDark />
        </Reveal>
        <Reveal delayMs={320}>
          <button type="button" onClick={onSeePricing} className="link-sweep mt-6 text-[14px]" style={{ fontFamily: F.sans, color: C.onDark }}>
            Compare the plans
          </button>
        </Reveal>
      </div>
    </PhotoCarousel>
  );
}
