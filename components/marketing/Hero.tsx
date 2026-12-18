"use client";

import { useState } from "react";
import Image from "next/image";
import { MARKETING_COLORS as C, MARKETING_FONT as F } from "./tokens";
import DepthStage from "./DepthStage";
import Reveal from "./Reveal";
import VerdictCard, { type VerdictCardData } from "./VerdictCard";
import { StatusTag } from "./ui";

// Photo: Michael Brown (@vettexan) on Unsplash (Unsplash License). Depth
// map generated locally from the photo (public/hero/dusk-depth.jpg).
const HERO_PHOTO = { small: "/hero/dusk-1280.jpg", large: "/hero/dusk-2400.jpg", depth: "/hero/dusk-depth.jpg", aspect: 2400 / 1354 };

export const DECISIONS = [
  { value: "renovation_evaluation", label: "Renovate now or wait" },
  { value: "sell_vs_rent", label: "Sell or rent it out" },
  { value: "rent_vs_buy", label: "Keep renting or buy" },
  { value: "refinance", label: "Refinance (coming soon)", disabled: true },
] as const;

const HERO_CARD: VerdictCardData = {
  title: "Rent or buy",
  subtitle: "Denver, CO · sample address",
  verdictLabel: "Buying favored",
  figureValue: "+$18,900",
  figureCaption: "projected equity after 3 years",
  secondaryLine: "$212/mo less than renting",
  confidence: 88,
  bullets: [
    "Rent-to-price ratio in this ZIP favors buying.",
    "Closing costs are recovered after 2.1 years.",
  ],
};

export default function Hero({ onGetStarted }: { onGetStarted: (address: string, scenario: string) => void }) {
  const [address, setAddress] = useState("");
  const [scenario, setScenario] = useState<string>(DECISIONS[0].value);

  return (
    <section
      aria-labelledby="hero-title"
      className="relative w-full overflow-hidden"
      style={{ backgroundColor: C.navy, minHeight: "max(640px, 100svh)" }}
    >
      {/* Photo layer: the <Image> is the first paint (LCP); the WebGL depth
          layer fades in over it once loaded and never blocks it. */}
      <div className="absolute inset-0" aria-hidden="true">
        <Image
          src={HERO_PHOTO.large}
          alt=""
          fill
          priority
          sizes="100vw"
          quality={70}
          className="object-cover"
          style={{ objectPosition: "50% 50%" }}
        />
        <DepthStage
          src={HERO_PHOTO.small}
          srcLarge={HERO_PHOTO.large}
          depth={HERO_PHOTO.depth}
          aspect={HERO_PHOTO.aspect}
          className="absolute inset-0 w-full h-full"
        />
        {/* Legibility: dark at the bottom-left where the copy sits, open sky
            and lit windows left visible at the top-right. */}
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(14,14,14,0.55) 0%, rgba(14,14,14,0.05) 26%, rgba(14,14,14,0.18) 52%, rgba(14,14,14,0.88) 100%), linear-gradient(90deg, rgba(14,14,14,0.62) 0%, rgba(14,14,14,0) 62%)",
          }}
        />
        {/* Narrow screens put the copy over the brightest part of the photo. */}
        <div className="absolute inset-0 lg:hidden" style={{ background: "linear-gradient(180deg, rgba(14,14,14,0.2) 0%, rgba(14,14,14,0.55) 35%, rgba(14,14,14,0.6) 100%)" }} />
      </div>

      <div className="relative mx-auto flex w-full max-w-7xl flex-col justify-end px-5 sm:px-8 lg:px-12" style={{ minHeight: "max(640px, 100svh)" }}>
        <div className="hidden xl:block absolute right-12 top-32 w-[360px]">
          <Reveal delayMs={700} variant="fade">
            <VerdictCard data={HERO_CARD} />
          </Reveal>
        </div>

        <div className="max-w-[720px] pt-32 pb-8 sm:pb-10">
          <div className="mk-hero-in" style={{ animationDelay: "60ms" }}>
            <div className="mb-6 flex flex-wrap items-center gap-3">
              <span style={{ fontFamily: F.mono, fontSize: "12px", letterSpacing: "0.14em", textTransform: "uppercase", color: C.gold }}>
                Independent property decisions
              </span>
              <span aria-hidden="true" className="hidden sm:inline-block" style={{ width: 28, height: 1, background: "rgba(212,175,55,0.6)" }} />
              <span style={{ fontFamily: F.mono, fontSize: "12px", letterSpacing: "0.14em", textTransform: "uppercase", color: C.onDarkMuted }}>
                United States
              </span>
            </div>
          </div>
          <div className="mk-hero-in" style={{ animationDelay: "140ms" }}>
            <h1
              id="hero-title"
              style={{
                fontFamily: F.display,
                fontWeight: 600,
                fontSize: "clamp(2.6rem, 1.6rem + 4.4vw, 5.4rem)",
                lineHeight: 1.02,
                letterSpacing: "-0.018em",
                color: C.onDark,
                textWrap: "balance",
              }}
            >
              The independent verdict on your biggest property decision.
            </h1>
          </div>
          <div className="mk-hero-in" style={{ animationDelay: "240ms" }}>
            <p className="mt-6 max-w-[560px]" style={{ fontFamily: F.sans, fontSize: "clamp(16px, 0.9rem + 0.35vw, 19px)", lineHeight: 1.6, color: "rgba(247,245,239,0.86)" }}>
              Renovate or wait, sell or rent, rent or buy: Evalative turns the question into one clear answer, the
              number behind it and your next step. No agent, lender or commission behind the math.
            </p>
          </div>
        </div>

        <div className="mk-hero-in w-full pb-5" style={{ animationDelay: "340ms" }}>
          <form
            role="search"
            aria-label="Try a sample evaluation"
            onSubmit={(e) => {
              e.preventDefault();
              onGetStarted(address.trim(), scenario);
            }}
            className="grid w-full grid-cols-1 overflow-hidden md:grid-cols-[1.4fr_1fr_auto]"
            style={{ backgroundColor: C.white, borderRadius: 2, boxShadow: "0 24px 60px -20px rgba(0,0,0,0.55)" }}
          >
            <div className="px-5 py-3.5 md:border-r" style={{ borderColor: C.hairlineOnLight }}>
              <label htmlFor="hero-address" className="block" style={{ fontFamily: F.mono, fontSize: "11px", letterSpacing: "0.1em", textTransform: "uppercase", color: C.inkMuted }}>
                Property address
              </label>
              <input
                id="hero-address"
                name="address"
                type="text"
                autoComplete="street-address"
                enterKeyHint="go"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="1420 Maple Ave, Denver, CO"
                className="mt-1 w-full bg-transparent outline-none placeholder:text-[#8A8A8A]"
                style={{ fontFamily: F.sans, fontSize: "16px", color: C.ink }}
              />
            </div>
            <div className="border-t px-5 py-3.5 md:border-t-0 md:border-r" style={{ borderColor: C.hairlineOnLight }}>
              <label htmlFor="hero-scenario" className="block" style={{ fontFamily: F.mono, fontSize: "11px", letterSpacing: "0.1em", textTransform: "uppercase", color: C.inkMuted }}>
                I&apos;m deciding
              </label>
              <select
                id="hero-scenario"
                name="scenario"
                value={scenario}
                onChange={(e) => setScenario(e.target.value)}
                className="mt-1 w-full cursor-pointer bg-transparent outline-none"
                style={{ fontFamily: F.sans, fontSize: "16px", color: C.ink }}
              >
                {DECISIONS.map((d) => (
                  <option key={d.value} value={d.value} disabled={"disabled" in d && d.disabled}>
                    {d.label}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              className="mk-btn min-h-[56px] px-8 text-[15px] font-semibold"
              style={{ fontFamily: F.sans, backgroundColor: C.gold, color: C.ink }}
            >
              See a sample verdict
            </button>
          </form>
        </div>

        <div className="mk-hero-in flex flex-wrap items-center gap-x-5 gap-y-3 pb-8 sm:pb-10" style={{ animationDelay: "420ms" }}>
          <StatusTag tone="sample" onDark>
            Demo runs on sample data
          </StatusTag>
          <span style={{ fontFamily: F.sans, fontSize: "13px", color: C.onDarkMuted }}>No account needed. Live data is in development.</span>
        </div>
      </div>
    </section>
  );
}
