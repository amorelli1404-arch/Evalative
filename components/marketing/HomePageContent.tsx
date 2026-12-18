"use client";

import { useRef, useState } from "react";
import Header from "./Header";
import Hero from "./Hero";
import LiveTourTeaser from "./LiveTourTeaser";
import StageStrip from "./StageStrip";
import InstantSampleReportPreview from "./InstantSampleReportPreview";
import DecisionGrid from "./DecisionGrid";
import InteractiveDemo, { type DemoPrefill } from "./InteractiveDemo";
import Methodology from "./Methodology";
import ValueProps from "./ValueProps";
import FounderNote from "./FounderNote";
import Roadmap from "./Roadmap";
import ComparisonMatrix from "./ComparisonMatrix";
import FoundingOffer from "./FoundingOffer";
import PricingSection from "./PricingSection";
import HomeFaq from "./HomeFaq";
import Footer from "./Footer";

/**
 * components/marketing/HomePageContent.tsx
 *
 * The interactive homepage. It lives here rather than in app/page.tsx so
 * that page can stay a server component and export its own metadata
 * (canonical URL, link-preview tags) and structured data.
 *
 * Order (design brief §2.0): hero (ink) -> tours + company stage (ivory)
 * -> the verdict (white) -> decisions (ivory) -> demo -> method ->
 * independence (the one dark statement) -> comparison -> works today /
 * coming next -> pricing -> founding list -> FAQ.
 *
 * Hero -> demo hand-off: the hero passes only the chosen decision; the demo
 * restarts with it picked. Without JS the hero form only lands on
 * /?decision=...#demo; once JS has loaded, the demo reads the decision
 * from the URL.
 */
export default function HomePageContent() {
  const demoRef = useRef<HTMLDivElement>(null);
  const [demoPrefill, setDemoPrefill] = useState<DemoPrefill | null>(null);

  const scrollTo = (el: Element | null) => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  };
  const scrollToDemo = () => scrollTo(demoRef.current);
  const scrollToPricing = () => scrollTo(document.getElementById("pricing"));

  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:bg-white focus:px-4 focus:py-2">
        Skip to content
      </a>
      <Header overlay />
      <main id="main" className="w-full" style={{ backgroundColor: "#FFFFFF" }}>
        <Hero
          onGetStarted={(goal) => {
            setDemoPrefill({ goal });
            // Below lg the section stacks its intro above the card, so scroll
            // straight to the card: the focused question is then on screen.
            const narrow = !window.matchMedia("(min-width: 1024px)").matches;
            scrollTo(narrow ? demoRef.current?.querySelector("[data-demo-card]") ?? demoRef.current : demoRef.current);
          }}
        />
        <LiveTourTeaser />
        <StageStrip />
        <InstantSampleReportPreview onGetStarted={scrollToDemo} />
        <DecisionGrid />
        <InteractiveDemo ref={demoRef} prefill={demoPrefill} />
        <Methodology />
        <ValueProps />
        <FounderNote />
        <ComparisonMatrix />
        <Roadmap />
        <PricingSection />
        <FoundingOffer onSeePricing={scrollToPricing} />
        <HomeFaq />
      </main>
      <Footer />
    </>
  );
}
