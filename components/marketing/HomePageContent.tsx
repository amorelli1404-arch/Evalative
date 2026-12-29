"use client";

import Header from "./Header";
import Hero from "./Hero";
import ProgressRail from "./ProgressRail";
import ChAgency from "./chapters/ChAgency";
import ChDashboard from "./chapters/ChDashboard";
import ChFaq from "./chapters/ChFaq";
import ChFlight from "./chapters/ChFlight";
import ChMethod from "./chapters/ChMethod";
import ChPricing from "./chapters/ChPricing";
import LastPage from "./closing/LastPage";
import BackToTop from "./light/BackToTop";
import LightLayer from "./light/LightLayer";
import "./evening.css";

/**
 * components/marketing/HomePageContent.tsx
 *
 * The homepage, for real estate agencies. It lives here rather than in
 * app/page.tsx so that page can stay a server component and export its own
 * metadata (canonical URL, link-preview tags) and structured data.
 *
 * Order (numbers come from the array order in chapters/chapters.ts):
 *   cover (Hero)     Los Angeles at first light, unnumbered, with the status line
 *   1 our-purpose   ChMethod      what it is for: the questions an agency gets
 *   2 dashboard      ChDashboard   pages of the sample dashboard
 *   3 flight         ChFlight      a house whose door opens: the way into the 3D flight (/flight)
 *   4 agency         ChAgency      one workspace for the whole agency
 *   5 pricing        ChPricing     the one plan
 *   6 faq            ChFaq         questions, at night
 *   last page        LastPage      one house with its lights on: the invitation and the footer
 *
 * Every part keeps its own state; nothing is handed from one to another.
 */
export default function HomePageContent() {
  return (
    <>
      <a href="#main" className="skip-link sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:bg-white focus:px-4 focus:py-2">
        Skip to content
      </a>
      <Header overlay />
      <ProgressRail />
      <div className="evening">
        <main id="main" className="w-full">
          <Hero />
          <ChMethod />
          <ChDashboard />
          <ChFlight />
          <ChAgency />
          <ChPricing />
          <ChFaq />
        </main>
        <LastPage />
      </div>
      <BackToTop />
      <LightLayer />
    </>
  );
}
