"use client";

import { useState } from "react";
import { COLORS, FONT_FAMILY } from "../../lib/design-tokens";
import PhotoCarousel, { type CarouselSlide } from "./PhotoCarousel";
import Reveal from "./Reveal";
import WordReveal from "./WordReveal";

const SLIDES: CarouselSlide[] = [
  { url: "https://images.unsplash.com/photo-1757359056339-22968344cce6?auto=format&fit=crop&w=1800&q=80", alt: "A modern home at dusk" },
  { url: "https://images.unsplash.com/photo-1613977257363-707ba9348227?auto=format&fit=crop&w=1800&q=80", alt: "A modern home with a swimming pool" },
  { url: "https://images.unsplash.com/photo-1558036117-15d82a90b9b1?auto=format&fit=crop&w=1800&q=80", alt: "A family home at golden hour" },
];

const SCENARIOS = [
  { value: "renovation_evaluation", label: "Should I renovate?" },
  { value: "sell_vs_rent", label: "Sell or rent it out?" },
  { value: "rent_vs_buy", label: "Should I buy?" },
];

export default function Hero({ onGetStarted }: { onGetStarted: (address: string, scenario: string) => void }) {
  const [address, setAddress] = useState("");
  const [scenario, setScenario] = useState(SCENARIOS[0].value);

  return (
    <PhotoCarousel slides={SLIDES} minHeight="100vh" overlayStrength="medium" slideDurationMs={6500} priority>
      <div className="max-w-3xl mx-auto px-6 flex flex-col items-center text-center" style={{ paddingTop: "140px", paddingBottom: "80px" }}>
        <WordReveal
          as="h1"
          text="The ultimate independent property evaluation"
          className="text-5xl sm:text-6xl leading-tight mb-6"
          style={{ fontFamily: FONT_FAMILY.display, fontWeight: 600, color: "#FFFFFF" }}
          staggerMs={55}
        />
        <Reveal delayMs={140}>
          <p className="max-w-xl text-lg leading-relaxed mb-10" style={{ fontFamily: FONT_FAMILY.body, color: "#F0F0F0" }}>
            Short, data-driven verdicts on renovating, selling, renting, or buying — with no agent,
            lender, or commission behind the numbers.
          </p>
        </Reveal>

        <Reveal delayMs={280} className="w-full max-w-2xl">
          <form
            role="search"
            aria-label="Evaluate a property"
            onSubmit={(e) => {
              e.preventDefault();
              onGetStarted(address, scenario);
            }}
            className="w-full flex flex-col sm:flex-row items-stretch rounded-sm overflow-hidden transition-shadow duration-300 shadow-[0_12px_40px_rgba(0,0,0,0.25)] focus-within:shadow-[0_18px_52px_rgba(0,0,0,0.35)]"
            style={{ backgroundColor: "#FFFFFF" }}
          >
            <div className="flex-1 px-5 py-4 sm:border-r" style={{ borderColor: COLORS.hairline }}>
              <label htmlFor="hero-address" className="block text-[10px] uppercase tracking-wide mb-1" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted, letterSpacing: "0.08em" }}>
                Address
              </label>
              <input
                id="hero-address"
                name="address"
                type="text"
                autoComplete="street-address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="123 Maple St, Springfield"
                className="w-full text-sm outline-none"
                style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}
              />
            </div>
            <div className="flex-1 px-5 py-4 sm:border-r" style={{ borderColor: COLORS.hairline }}>
              <label htmlFor="hero-scenario" className="block text-[10px] uppercase tracking-wide mb-1" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted, letterSpacing: "0.08em" }}>
                Scenario
              </label>
              <select
                id="hero-scenario"
                name="scenario"
                value={scenario}
                onChange={(e) => setScenario(e.target.value)}
                className="w-full text-sm outline-none bg-transparent"
                style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}
              >
                {SCENARIOS.map((s) => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              className="group px-8 py-4 text-sm uppercase tracking-wide font-medium transition-transform duration-200 hover:-translate-y-0.5 active:translate-y-0"
              style={{ fontFamily: FONT_FAMILY.body, backgroundColor: COLORS.gold, color: "#1A1A1A", letterSpacing: "0.08em" }}
            >
              <span className="inline-flex items-center gap-1.5">
                Evaluate
                <span className="inline-block transition-transform duration-200 group-hover:translate-x-0.5">→</span>
              </span>
            </button>
          </form>
        </Reveal>
        <Reveal delayMs={400} className="mt-4">
          <span className="text-xs" style={{ fontFamily: FONT_FAMILY.mono, color: "#D8D8D8" }}>
            No account needed to try it
          </span>
        </Reveal>
      </div>
    </PhotoCarousel>
  );
}
