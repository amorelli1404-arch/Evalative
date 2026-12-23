"use client";

import { memo, useCallback, useRef, useState } from "react";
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
import { getChapter } from "./chapters/chapters";
import LastPage from "./closing/LastPage";
import BackToTop from "./light/BackToTop";
import LightLayer from "./light/LightLayer";
import "./evening.css";

// The hand-off to the sample changes only the decisions. The rest is not rendered again in the frame the page sets off in.
const Menu = memo(Header);
const Cover = memo(Hero);
const Rail = memo(ProgressRail);
const Tours = memo(ChTours);
const Verdict = memo(ChVerdict);
const Method = memo(ChMethod);
const Independence = memo(ChIndependence);
const Pricing = memo(ChPricing);
const Faq = memo(ChFaq);
const Last = memo(LastPage);
const ToTop = memo(BackToTop);
const Light = memo(LightLayer);

/**
 * components/marketing/HomePageContent.tsx
 *
 * The interactive homepage. It lives here rather than in app/page.tsx so
 * that page can stay a server component and export its own metadata
 * (canonical URL, link-preview tags) and structured data.
 *
 * Order (the owner's, 23 Dec 2026: about us and the prices first, the drone
 * tours last; numbers come from the array order in chapters/chapters.ts):
 *   cover (Hero)     Los Angeles at first light, unnumbered, with the status line
 *   1 independence   ChIndependence  Long Beach at dusk, who we are, the comparison
 *   2 pricing        ChPricing       three plans on one sheet, the waitlist
 *   3 decisions      ChDecisions     four tall photographs, the sample (#demo)
 *   4 verdict        ChVerdict       the answer on one sheet
 *   5 how-it-works   ChMethod        three steps beside one picture
 *   6 faq            ChFaq           questions, at night
 *   7 tours          ChTours         the film, then the rooms one by one
 *   last page        LastPage        one house with its lights on: the invitation and the footer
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
      <a href="#main" className="skip-link sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:bg-white focus:px-4 focus:py-2">
        Skip to content
      </a>
      <Menu overlay />
      <Rail />
      <div className="evening">
        <main id="main" className="w-full">
          <Cover onGetStarted={handoff} />
          <Independence onComparePlans={comparePlans} />
          <Pricing />
          <ChDecisions ref={demoRef} prefill={demoPrefill} />
          <Verdict onGetStarted={trySample} />
          <Method onTrySample={trySample} />
          <Faq />
          <Tours />
        </main>
        <Last cta={getChapter("faq").cta} onTrySample={trySample} />
      </div>
      <ToTop />
      <Light />
    </>
  );
}
