"use client";

import { useRouter } from "next/navigation";
import { memo, useCallback, useEffect, useRef, useState } from "react";
import Header from "./Header";
import Hero, { type HeroDecision } from "./Hero";
import ProgressRail from "./ProgressRail";
import type { DemoPrefill } from "./InteractiveDemo";
import ChFlight from "./chapters/ChFlight";
import ChDecisions, { scrollToDemoCard } from "./chapters/ChDecisions";
import ChIndependence from "./chapters/ChIndependence";
import ChPricing from "./chapters/ChPricing";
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
const Flight = memo(ChFlight);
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
 * Order: five sections, so that a first visitor understands it by reading on
 * (27 Dec 2026; numbers come from the array order in chapters/chapters.ts):
 *   cover (Hero)     Los Angeles at first light, unnumbered, with the status line
 *   1 independence   ChIndependence  Long Beach at dusk: what Evalative is, how it
 *                                    works in three steps, why to trust an answer
 *   2 decisions      ChDecisions     four tall photographs, a sample answer behind each (#demo)
 *   3 flight         ChFlight        one large button: the 3D flight, a page of its own
 *   4 pricing        ChPricing       three plans on one sheet, and the questions (#faq)
 *   last page        LastPage        one house with its lights on: the invitation and the footer
 *
 * The cover's gold button goes to the dashboard. "See a sample answer" beside it
 * hands the picked decision over to the demo: set the prefill and scroll the
 * demo card into view. The demo focuses the answer itself once it has rendered,
 * so focus is not moved here. Without JS the link opens /?decision=...#demo and
 * the demo reads the decision from the URL once JS has loaded.
 * The tour (quick-tour/QuickTour.tsx, with the invitation for newcomers) opens
 * from the three steps.
 */

/** Old addresses of a chapter that is on /about now. */
const MOVED: Record<string, string> = { "#dashboard": "/about#dashboard", "#verdict": "/about#dashboard" };

export default function HomePageContent() {
  const demoRef = useRef<HTMLDivElement>(null);
  const [demoPrefill, setDemoPrefill] = useState<DemoPrefill | null>(null);

  const handoff = useCallback((goal: HeroDecision) => {
    setDemoPrefill({ goal });
    scrollToDemoCard(demoRef.current);
  }, []);

  const router = useRouter();
  useEffect(() => {
    const moved = MOVED[window.location.hash];
    if (moved) router.replace(moved);
  }, [router]);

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
          <Independence />
          <ChDecisions ref={demoRef} prefill={demoPrefill} />
          <Flight />
          <Pricing />
        </main>
        <Last />
      </div>
      <ToTop />
      <Light />
    </>
  );
}
