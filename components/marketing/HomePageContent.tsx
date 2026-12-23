"use client";

import { memo, useCallback, useRef, useState } from "react";
import Header from "./Header";
import Hero, { type HeroDecision } from "./Hero";
import ProgressRail, { scrollToChapter } from "./ProgressRail";
import type { DemoPrefill } from "./InteractiveDemo";
import ChFlight from "./chapters/ChFlight";
import ChDecisions, { scrollToDemoCard, startSample } from "./chapters/ChDecisions";
import ChDashboard from "./chapters/ChDashboard";
import ChMethod from "./chapters/ChMethod";
import ChIndependence from "./chapters/ChIndependence";
import ChPricing from "./chapters/ChPricing";
import ChFaq from "./chapters/ChFaq";
import { getChapter } from "./chapters/chapters";
import LastPage from "./closing/LastPage";
import BackToTop from "./light/BackToTop";
import LightLayer from "./light/LightLayer";
import QuickTour from "./quick-tour/QuickTour";
import "./evening.css";

// The hand-off to the sample changes only the decisions. The rest is not rendered again in the frame the page sets off in.
const Menu = memo(Header);
const Cover = memo(Hero);
const Rail = memo(ProgressRail);
const Tour = memo(QuickTour);
const Independence = memo(ChIndependence);
const Pricing = memo(ChPricing);
const Dashboard = memo(ChDashboard);
const Flight = memo(ChFlight);
const Method = memo(ChMethod);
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
 * Order (the owner's, 23 Dec 2026: about us and the prices first, then the
 * product; numbers come from the array order in chapters/chapters.ts):
 *   cover (Hero)     Los Angeles at first light, unnumbered, with the status line
 *   1 independence   ChIndependence  Long Beach at dusk, who we are, the comparison
 *   2 pricing        ChPricing       three plans on one sheet
 *   3 decisions      ChDecisions     four tall photographs, a sample answer behind each (#demo)
 *   4 dashboard      ChDashboard     three pages of the real sample dashboard
 *   5 flight         ChFlight        one large button: the 3D flight, a page of its own
 *   6 how-it-works   ChMethod        three steps beside one picture
 *   7 faq            ChFaq           questions, at night
 *   last page        LastPage        one house with its lights on: the invitation and the footer
 *
 * The cover's button goes to the dashboard (chapter 4). "Quick tour" beside it
 * opens the tour (quick-tour/QuickTour.tsx, with the invitation for newcomers).
 * "See a sample answer" hands the picked decision over to the demo: set the prefill
 * and scroll the demo card into view. The demo focuses the answer itself once
 * it has rendered, so focus is not moved here.
 * "See a sample answer" style actions (no prefill) scroll and focus the
 * first control. Without JS the link opens /?decision=...#demo and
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
        <Tour />
        <main id="main" className="w-full">
          <Cover onAsk={handoff} />
          <Independence onComparePlans={comparePlans} />
          <Pricing />
          <ChDecisions ref={demoRef} prefill={demoPrefill} />
          <Dashboard onGetStarted={trySample} />
          <Flight />
          <Method onTrySample={trySample} />
          <Faq />
        </main>
        <Last cta={getChapter("faq").cta} />
      </div>
      <ToTop />
      <Light />
    </>
  );
}
