"use client";

import { useState } from "react";
import { MARKETING_COLORS, MARKETING_FONT } from "./tokens";
import PhotoCarousel, { type CarouselSlide } from "./PhotoCarousel";
import Reveal from "./Reveal";
import WordReveal from "./WordReveal";
import VerdictCard, { type VerdictCardData } from "./VerdictCard";

const SLIDES: CarouselSlide[] = [
  // Photo credit: Michael Brown (@vettexan) on Unsplash
  { url: "https://images.unsplash.com/photo-1757359056339-22968344cce6?auto=format&fit=crop&w=1800&q=80", alt: "A modern home at dusk" },
  // Photo credit: John Fornander (@johnfo) on Unsplash
  { url: "https://images.unsplash.com/photo-1613977257363-707ba9348227?auto=format&fit=crop&w=1800&q=80", alt: "A modern home with a swimming pool" },
  // Photo credit: Bailey Anselme (@pbanselme) on Unsplash
  { url: "https://images.unsplash.com/photo-1558036117-15d82a90b9b1?auto=format&fit=crop&w=1800&q=80", alt: "A family home at golden hour" },
];

const SCENARIOS = [
  { value: "renovation_evaluation", label: "Should I renovate?" },
  { value: "sell_vs_rent", label: "Sell or rent it out?" },
  { value: "rent_vs_buy", label: "Should I buy?" },
];

const HERO_CARD: VerdictCardData = {
  title: "Property evaluation",
  subtitle: "Denver, CO — sample address",
  verdictLabel: "Buying Favored",
  figureValue: "+$18,900",
  figureCaption: "projected equity over 3 years",
  secondaryLine: "$212/mo cheaper than renting",
  confidence: 88,
  bullets: [
    "Local mortgage rates have eased 0.4 points this quarter.",
    "Rent-to-price ratio in this ZIP currently favors buying.",
    "Breakeven on closing costs lands at 3.2 years — within a typical stay.",
  ],
};

export default function Hero({ onGetStarted }: { onGetStarted: (address: string, scenario: string) => void }) {
  const [address, setAddress] = useState("");
  const [scenario, setScenario] = useState(SCENARIOS[0].value);

  return (
    <PhotoCarousel slides={SLIDES} minHeight="100vh" overlayStrength="medium" slideDurationMs={6500} priority>
      <div className="relative w-full h-screen flex flex-col justify-end px-6 md:px-10">
        {/* Floating verdict card -- desktop only, matching the reference's
            asymmetric layout; mobile gets a plain link instead (below). */}
        <div className="hidden lg:block absolute top-28 right-6 md:right-10 w-full max-w-sm">
          <VerdictCard data={HERO_CARD} />
        </div>

        <div className="max-w-2xl pb-8">
          <WordReveal
            as="h1"
            text="The ultimate independent property evaluation"
            className="text-5xl sm:text-6xl leading-[1.05] mb-6"
            style={{ fontFamily: MARKETING_FONT.sans, fontWeight: 800, color: "#FFFFFF" }}
            staggerMs={55}
          />
          <Reveal delayMs={140}>
            <p className="max-w-xl text-lg leading-relaxed" style={{ fontFamily: MARKETING_FONT.sans, color: "rgba(255,255,255,0.88)" }}>
              Short, data-driven verdicts on renovating, selling, renting, or buying — with no agent,
              lender, or commission behind the numbers.
            </p>
          </Reveal>
        </div>

        <Reveal delayMs={280} className="w-full pb-6">
          <form
            role="search"
            aria-label="Evaluate a property"
            onSubmit={(e) => {
              e.preventDefault();
              onGetStarted(address, scenario);
            }}
            className="w-full flex flex-col sm:flex-row items-stretch overflow-hidden"
            style={{ backgroundColor: MARKETING_COLORS.cardIvory, borderRadius: 2, boxShadow: "0 12px 40px rgba(0,0,0,0.25)" }}
          >
            <div className="flex-1 px-5 py-4 sm:border-r" style={{ borderColor: MARKETING_COLORS.hairlineOnLight }}>
              <label htmlFor="hero-address" className="block text-xs font-semibold mb-1" style={{ fontFamily: MARKETING_FONT.sans, color: MARKETING_COLORS.ink }}>
                Property address
              </label>
              <input
                id="hero-address"
                name="address"
                type="text"
                autoComplete="street-address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="123 Maple St, Springfield"
                className="w-full text-sm outline-none bg-transparent"
                style={{ fontFamily: MARKETING_FONT.sans, color: MARKETING_COLORS.ink }}
              />
            </div>
            <div className="flex-1 px-5 py-4 sm:border-r" style={{ borderColor: MARKETING_COLORS.hairlineOnLight }}>
              <label htmlFor="hero-scenario" className="block text-xs font-semibold mb-1" style={{ fontFamily: MARKETING_FONT.sans, color: MARKETING_COLORS.ink }}>
                Deciding
              </label>
              <select
                id="hero-scenario"
                name="scenario"
                value={scenario}
                onChange={(e) => setScenario(e.target.value)}
                className="w-full text-sm outline-none bg-transparent"
                style={{ fontFamily: MARKETING_FONT.sans, color: MARKETING_COLORS.ink }}
              >
                {SCENARIOS.map((s) => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              className="px-8 py-4 text-sm font-semibold transition-colors duration-150"
              style={{ fontFamily: MARKETING_FONT.sans, backgroundColor: MARKETING_COLORS.navy, color: MARKETING_COLORS.cardIvory }}
            >
              Evaluate
            </button>
          </form>
        </Reveal>
        <Reveal delayMs={400} className="pb-6 flex items-center gap-4 flex-wrap">
          <span className="text-xs" style={{ fontFamily: MARKETING_FONT.mono, color: "rgba(255,255,255,0.75)" }}>
            No account needed to try it
          </span>
          <span className="lg:hidden text-xs underline" style={{ fontFamily: MARKETING_FONT.mono, color: "#FFFFFF" }}>
            See an instant sample report
          </span>
        </Reveal>
      </div>
    </PhotoCarousel>
  );
}
