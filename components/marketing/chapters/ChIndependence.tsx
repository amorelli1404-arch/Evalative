"use client";

// components/marketing/chapters/ChIndependence.tsx
//
// Chapter 05 "Independent by design".
//
//   ChapterFrame #independence (ink, mk-focus-dark)
//     the opening screen: Long Beach at dusk (DuskPhoto), low on it the
//       chapter's name, the statement in large letters and three facts
//     on the ground below it:
//       ComparisonMatrix: a table (inner id "compare")
//       ValueProps: what follows for the verdict and the numbers, as lines
//
// The statement is the picture's one large line, so the h2 stays small here
// (independence.css). ChapterIntro's promise line, "No commissions and no
// referral fees.", is what the facts show: it is kept for screen readers only.
//
// Primary action "Compare plans" (#pricing): ChapterIntro prevents the
// default jump and calls onComparePlans (HomePageContent scrolls to 06).
// Without JS it is a plain #pricing link.

import ChapterFrame from "./ChapterFrame";
import ChapterIntro from "./ChapterIntro";
import ComparisonMatrix from "../ComparisonMatrix";
import DuskPhoto from "../independence/DuskPhoto";
import Facts from "../independence/Facts";
import LineReveal from "../motion/LineReveal";
import ValueProps from "../ValueProps";
import "../independence.css";

export default function ChIndependence({ onComparePlans }: { onComparePlans: () => void }) {
  return (
    // chapter--photo without a backdrop prop: the photo belongs to the first screen only.
    <ChapterFrame id="independence" className="chapter--photo">
      {/* data-clear-photo: the progress rail stands on a photo here (ProgressRail.tsx). */}
      <div className="stand" data-clear-photo="">
        <DuskPhoto />
        <div className="stand__text">
          <div className="wrap">
            <ChapterIntro id="independence" onCtaClick={() => onComparePlans()} className="stand__intro">
              <h3 id="independence-statement" className="title stand__words">
                <LineReveal text="Evalative has no stake in what you decide." start="top 88%" />
              </h3>
            </ChapterIntro>
            <Facts />
          </div>
        </div>
      </div>
      <div className="wrap">
        <ComparisonMatrix />
        <ValueProps />
      </div>
    </ChapterFrame>
  );
}
