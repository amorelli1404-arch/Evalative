"use client";

import { useRef, useState } from "react";
import Header from "./Header";
import Hero from "./Hero";
import LiveTourTeaser from "./LiveTourTeaser";
import InstantSampleReportPreview from "./InstantSampleReportPreview";
import DecisionGrid from "./DecisionGrid";
import InteractiveDemo, { type DemoPrefill } from "./InteractiveDemo";
import Methodology from "./Methodology";
import ValueProps from "./ValueProps";
import SampleEvaluations from "./SampleEvaluations";
import Roadmap from "./Roadmap";
import Destinations from "./Destinations";
import NearbyMatchFeature from "./NearbyMatchFeature";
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
 * Order: dark opening (hero, tours) -> the product (verdict, decisions,
 * demo) -> why trust it (method, independence, examples, roadmap) ->
 * scope (markets, Nearby Match, comparison) -> plans and questions.
 */
export default function HomePageContent() {
  const demoRef = useRef<HTMLDivElement>(null);
  const [demoPrefill, setDemoPrefill] = useState<DemoPrefill | null>(null);

  const scrollTo = (el: Element | null) => el?.scrollIntoView({ behavior: "smooth", block: "start" });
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
          onGetStarted={(address, scenario) => {
            setDemoPrefill({ address, scenario });
            scrollToDemo();
          }}
        />
        <LiveTourTeaser />
        <InstantSampleReportPreview onGetStarted={scrollToDemo} />
        <DecisionGrid />
        <InteractiveDemo ref={demoRef} prefill={demoPrefill} />
        <Methodology />
        <ValueProps />
        <SampleEvaluations onExploreAll={scrollToDemo} />
        <Roadmap />
        <Destinations />
        <NearbyMatchFeature onSeePricing={scrollToPricing} />
        <ComparisonMatrix />
        <FoundingOffer onSeePricing={scrollToPricing} />
        <PricingSection />
        <HomeFaq />
      </main>
      <Footer />
    </>
  );
}
