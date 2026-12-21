"use client";

import { useState } from "react";
import Image from "next/image";
import { MARKETING_COLORS as C, MARKETING_FONT as F } from "./tokens";
import dynamic from "next/dynamic";
import StageStrip from "./StageStrip";
import { isModifiedClick, scrollToChapter } from "./ProgressRail";
import VerdictCard, { type VerdictCardData } from "./VerdictCard";
import { SAMPLES, SAMPLE_HOME } from "../../lib/marketingSamples";

// Progressive enhancement over the poster (never the first paint, absolutely positioned): loaded
// after hydration so its WebGL code stays out of the homepage's First Load JS.
const DepthStage = dynamic(() => import("./DepthStage"), { ssr: false });

// Photo: Michael Brown (@vettexan) on Unsplash (Unsplash License). Depth
// map generated locally from the photo (public/hero/dusk-depth.jpg).
const HERO_PHOTO = { small: "/hero/dusk-1280.jpg", large: "/hero/dusk-2400.jpg", depth: "/hero/dusk-depth.jpg", aspect: 2400 / 1354 };

export type HeroDecision = "renovation_evaluation" | "sell_vs_rent" | "rent_vs_buy";

// The decision chips. Refinance is shown so visitors know it is planned, but
// it cannot be picked: the demo engine has no refinance formulas yet.
export const DECISIONS: readonly { value: HeroDecision | "refinance"; label: string; soon?: boolean }[] = [
  { value: "renovation_evaluation", label: "Renovate or wait" },
  { value: "sell_vs_rent", label: "Sell or rent it out" },
  { value: "rent_vs_buy", label: "Keep renting or buy" },
  { value: "refinance", label: "Refinance", soon: true },
];

// Floating card: the canonical Rent-or-buy sample, computed by the demo
// engine (lib/marketingSamples.ts). Verdict, number and confidence only.
const RENT_OR_BUY = SAMPLES.rent_vs_buy;
const HERO_CARD: VerdictCardData = {
  title: "Rent or buy",
  subtitle: `${SAMPLE_HOME.label} · ${SAMPLE_HOME.summary}`,
  verdictLabel: RENT_OR_BUY.verdict,
  figureValue: RENT_OR_BUY.number,
  figureCaption: RENT_OR_BUY.numberCaption,
  confidence: RENT_OR_BUY.confidence,
};

export default function Hero({ onGetStarted }: { onGetStarted: (decision: HeroDecision) => void }) {
  const [decision, setDecision] = useState<HeroDecision>("renovation_evaluation");

  return (
    <section
      id="top"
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

      <div className="relative mx-auto flex w-full max-w-[1200px] flex-col justify-end px-5 sm:px-8 lg:px-12" style={{ minHeight: "max(640px, 100svh)" }}>
        {/* The text column leaves room for the floating card from 1024px up
            (card 320px at lg, 360px from xl, plus a 40px gap). */}
        <div className="max-w-[720px] pt-32 pb-8 sm:pb-10 lg:max-w-[min(720px,calc(100%_-_360px))] xl:max-w-[min(720px,calc(100%_-_400px))]">
          <div className="mk-hero-in" style={{ animationDelay: "0ms" }}>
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
          <div className="mk-hero-in" style={{ animationDelay: "80ms" }}>
            <h1
              id="hero-title"
              style={{
                fontFamily: F.display,
                fontWeight: 600,
                fontSize: "clamp(2.5rem, 1.3rem + 4.4vw, 5.25rem)",
                lineHeight: 1.03,
                letterSpacing: "-0.018em",
                color: C.onDark,
                textWrap: "balance",
              }}
            >
              The independent verdict on your biggest property decision.
            </h1>
          </div>
          <div className="mk-hero-in" style={{ animationDelay: "160ms" }}>
            <p className="mt-6 max-w-[560px]" style={{ fontFamily: F.sans, fontSize: "clamp(16px, 0.9rem + 0.35vw, 19px)", lineHeight: 1.6, color: "rgba(247,245,239,0.86)", textWrap: "pretty" }}>
              Renovate, sell, rent or buy: one clear answer, the number behind it, and how sure it is. No commissions. No referral fees.
            </p>
          </div>
        </div>

        <div className="mk-hero-in w-full" style={{ animationDelay: "240ms" }}>
          {/* Without JS the form lands on /?decision=...#demo (the demo's first
              step). With JS the page scrolls to the demo and starts it with
              this decision picked. */}
          <form
            method="get"
            action="/#demo"
            aria-label="Pick a decision for the sample verdict"
            onSubmit={(e) => {
              e.preventDefault();
              onGetStarted(decision);
            }}
            // 1024–1279px: the four options get the full row and the button its own row, so no label wraps.
            className="grid w-full grid-cols-1 gap-4 p-4 sm:p-5 lg:gap-5 xl:grid-cols-[1fr_auto] xl:items-end"
            style={{ backgroundColor: C.white, borderRadius: 2, boxShadow: "0 24px 60px -20px rgba(0,0,0,0.55)" }}
          >
            <fieldset className="min-w-0">
              <legend className="mb-3" style={{ fontFamily: F.sans, fontSize: "14px", fontWeight: 600, color: C.ink }}>
                What are you deciding?
              </legend>
              <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
                {DECISIONS.map((d) => {
                  const id = `hero-decision-${d.value}`;
                  if (d.soon) {
                    return (
                      <label key={d.value} htmlFor={id} className="relative block cursor-not-allowed">
                        <input id={id} type="radio" name="decision" value={d.value} disabled aria-disabled="true" className="peer sr-only" />
                        <span
                          className="flex h-full min-h-[48px] items-center justify-center gap-2 px-3 py-2 text-center"
                          style={{ fontFamily: F.sans, fontSize: "15px", fontWeight: 500, color: C.inkMuted, border: `1px dashed ${C.inputBorder}`, borderRadius: 2, backgroundColor: C.ivory }}
                        >
                          {d.label}
                          <span
                            style={{ fontFamily: F.mono, fontSize: "11px", letterSpacing: "0.08em", textTransform: "uppercase", fontWeight: 500, color: C.goldText, border: `1px solid ${C.goldText}`, borderRadius: 2, padding: "1px 5px", lineHeight: 1.3 }}
                          >
                            Soon
                          </span>
                        </span>
                      </label>
                    );
                  }
                  const value = d.value as HeroDecision;
                  const checked = decision === value;
                  return (
                    <label key={d.value} htmlFor={id} className="relative block cursor-pointer">
                      <input
                        id={id}
                        type="radio"
                        name="decision"
                        value={value}
                        checked={checked}
                        onChange={() => setDecision(value)}
                        className="peer sr-only"
                      />
                      <span
                        className="flex h-full min-h-[48px] items-center justify-center px-3 py-2 text-center transition-colors duration-200 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#1A1A1A]"
                        style={{
                          fontFamily: F.sans,
                          fontSize: "15px",
                          fontWeight: checked ? 600 : 500,
                          color: checked ? C.white : C.ink,
                          backgroundColor: checked ? C.ink : C.white,
                          border: `1px solid ${checked ? C.ink : C.inputBorder}`,
                          borderRadius: 2,
                        }}
                      >
                        {d.label}
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
            <button
              type="submit"
              className="mk-btn min-h-[52px] w-full px-8 text-[15px] font-semibold xl:w-auto"
              style={{ fontFamily: F.sans, backgroundColor: C.gold, color: C.ink, border: `1px solid ${C.gold}`, borderRadius: 2 }}
            >
              See a sample verdict
            </button>
          </form>
          <p className="mt-3 lg:text-right" style={{ fontFamily: F.sans, fontSize: "13px", lineHeight: 1.5, color: C.onDarkMuted }}>
            No account needed · Runs on a sample home, not your address
          </p>
          {/* Quiet pointer to chapter 01, the drone tour directly below the cover. */}
          <p className="mk-focus-dark mt-1 lg:text-right">
            <a
              href="#tours"
              onClick={(e) => {
                if (!isModifiedClick(e) && scrollToChapter("tours")) e.preventDefault();
              }}
              className="link-sweep inline-flex min-h-[44px] items-center gap-1.5"
              style={{ fontFamily: F.sans, fontSize: "14px", fontWeight: 500, color: C.onDark }}
            >
              Watch the drone tour
              <span aria-hidden="true">↓</span>
            </a>
          </p>
        </div>

        {/* Status ledger (build-spec §1.3): replaces the old 11px pill. Facts
            from STAGE_FACTS; on a solid 72% ink strip for AA contrast. */}
        <div className="mk-hero-in pb-8 pt-4 sm:pb-10" style={{ animationDelay: "240ms" }}>
          <StageStrip variant="cover" />
        </div>

        {/* Floating sample card, from 1024px up. Placed after the copy in the
            DOM so screen readers meet the headline first. */}
        <div role="group" aria-label="Sample verdict" className="mk-hero-in absolute right-12 top-32 hidden w-[320px] lg:block xl:w-[360px]" style={{ animationDelay: "320ms" }}>
          <VerdictCard data={HERO_CARD} />
        </div>
      </div>
    </section>
  );
}
