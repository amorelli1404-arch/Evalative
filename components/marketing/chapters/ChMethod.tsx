"use client";

// components/marketing/chapters/ChMethod.tsx
//
// Chapter 05 "How it works" (build-spec §1, §6 WP-E). White.
//
//   ChapterFrame #how-it-works
//     split opener: ChapterIntro (columns 1-5) + the aerial street-grid
//       photo (H2-ru, columns 6-12 at 4:3, bleeding to the right viewport
//       edge; 16:9 on top on mobile). Reveal only, NO parallax: the
//       Methodology timeline below is this chapter's one scrubbed layer
//       (build-spec §3.4 concurrency budget).
//     Methodology body (old headline as h3, the five-step timeline with a
//       scrubbed vertical RuleDraw, the planned data sources with "None of
//       these is connected yet", and the Destinations strip).
//
// Primary action "See it on the sample home" (#demo): ChapterIntro prevents
// the default jump and calls onTrySample, which scrolls to the demo card
// and focuses it (HomePageContent). Without JS it is a plain #demo link.

import ChapterFrame from "./ChapterFrame";
import ChapterIntro from "./ChapterIntro";
import ChapterPhoto from "./ChapterPhoto";
import Methodology from "../Methodology";

export default function ChMethod({ onTrySample }: { onTrySample: () => void }) {
  return (
    <ChapterFrame id="how-it-works">
      <div className="mx-auto w-full max-w-[1200px] px-5 sm:px-8 lg:px-12">
        <div className="grid items-center gap-y-10 pb-16 lg:min-h-[88svh] lg:grid-cols-12 lg:gap-x-12 lg:py-24">
          <ChapterIntro id="how-it-works" onCtaClick={() => onTrySample()} className="lg:col-span-5 lg:col-start-1 lg:row-start-1" />
          {/* Decorative photo (alt ""): visually first on mobile, right-hand bleed on desktop. */}
          <div className="order-first -mx-5 sm:-mx-8 lg:order-none lg:col-span-7 lg:col-start-6 lg:row-start-1 lg:ml-0 lg:mr-[calc(-48px_-_max(0px,(100vw_-_1200px)/2))]">
            <ChapterPhoto photo="aerial" variant="split" parallax={false} />
          </div>
        </div>
      </div>
      <Methodology className="pb-[72px] pt-4 md:pb-24 lg:pt-8 xl:pb-32" />
    </ChapterFrame>
  );
}
