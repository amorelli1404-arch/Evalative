"use client";

import { useCallback, useRef, useState } from "react";
import Header from "./Header";
import Hero, { type HeroDecision } from "./Hero";
import ProgressRail, { scrollToChapter } from "./ProgressRail";
import type { DemoPrefill } from "./InteractiveDemo";
import ChTours from "./chapters/ChTours";
import ChDecisions, { scrollToDemoCard, startSample } from "./chapters/ChDecisions";
import ChVerdict from "./chapters/ChVerdict";
import ChMethod from "./chapters/ChMethod";
import ChIndependence from "./chapters/ChIndependence";
import ChPricing from "./chapters/ChPricing";
import ChFaq from "./chapters/ChFaq";
import Footer from "./Footer";
import BackToTop from "./light/BackToTop";
import LightLayer from "./light/LightLayer";
import VoxelLayer from "./voxels/VoxelLayer";
import "./evening.css";

/**
 * components/marketing/HomePageContent.tsx
 *
 * The interactive homepage. It lives here rather than in app/page.tsx so
 * that page can stay a server component and export its own metadata
 * (canonical URL, link-preview tags) and structured data.
 *
 * Order (build-spec §1 + OWNER FINAL DECISIONS, 18 Dec 2026; numbers come
 * from the array order in chapters/chapters.ts):
 *   cover (Hero, Los Angeles at sunset, unnumbered, with the status line)
 *   01 tours         ChTours         ivory opener -> film -> ink end card
 *   02 decisions     ChDecisions     ivory, decision picker + sample (#demo)
 *   03 verdict       ChVerdict       ivory, the four-part card
 *   04 how-it-works  ChMethod        white
 *   05 independence  ChIndependence  ink
 *   06 pricing       ChPricing       ivory (founding list last)
 *   07 faq           ChFaq           white (works today / coming next first)
 *   footer (ink)
 * Roadmap, Founder note and the small tours teaser are no longer on the
 * homepage; their facts live in the cover ledger, the FAQ's "What works
 * today" item and the footer status line.
 *
 * Hand-off to the demo (the cover's button): set the prefill
 * and scroll the demo card into view. The demo focuses its first answer
 * itself once the questions have rendered, so focus is not moved here.
 * "Try the sample" style actions (no prefill) scroll and focus the
 * first control. Without JS the button opens /?decision=...#demo and
 * the demo reads the decision from the URL once JS has loaded.
 */
export default function HomePageContent() {
  const demoRef = useRef<HTMLDivElement>(null);
  const [demoPrefill, setDemoPrefill] = useState<DemoPrefill | null>(null);

  const handoff = useCallback((goal: HeroDecision) => {
    setDemoPrefill({ goal });
    scrollToDemoCard(demoRef.current);
  }, []);
  const trySample = useCallback(() => startSample(demoRef.current), []);
  const comparePlans = useCallback(() => {
    scrollToChapter("pricing");
  }, []);

  return (
    <>
      <a href="#main" className="sr-only focus-visible:not-sr-only focus-visible:fixed focus-visible:left-4 focus-visible:top-4 focus-visible:z-[60] focus-visible:bg-white focus-visible:px-4 focus-visible:py-2">
        Skip to content
      </a>
      <Header overlay />
      <ProgressRail />
      <div className="evening">
        <VoxelLayer />
        <main id="main" className="w-full">
          <Hero onGetStarted={handoff} />
          <ChTours />
          <ChDecisions ref={demoRef} prefill={demoPrefill} />
          <ChVerdict onGetStarted={trySample} />
          <ChMethod onTrySample={trySample} />
          <ChIndependence onComparePlans={comparePlans} />
          <ChPricing />
          <ChFaq onTrySample={trySample} />
        </main>
        <Footer />
      </div>
      <BackToTop />
      <LightLayer />
    </>
  );
}
