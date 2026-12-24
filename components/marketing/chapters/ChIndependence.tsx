"use client";

// components/marketing/chapters/ChIndependence.tsx
//
// Chapter 01 "About Evalative".
//
//   ChapterFrame #independence (ink, mk-focus-dark)
//     the opening screen: Long Beach at dusk (DuskPhoto), low on it the
//       chapter's name, the statement in large letters and three facts
//     on the ground below it (.weighs):
//       ValueProps: what Evalative is for, and what holds for every answer
//       ComparisonMatrix: a table in a fold (inner id "compare")
//
// The statement is the picture's one large line, so the h2 stays small here
// (independence.css). ChapterIntro's promise line is kept for screen readers
// only: the statement and the facts say it to everyone else.
//
// Primary action "Compare plans" (#pricing): ChapterIntro prevents the
// default jump and calls onComparePlans (HomePageContent scrolls there).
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
                <LineReveal text="What you decide never changes what we earn." start="top 88%" />
              </h3>
            </ChapterIntro>
            <Facts />
          </div>
        </div>
      </div>
      <div className="wrap weighs">
        <ValueProps />
        <ComparisonMatrix />
      </div>
    </ChapterFrame>
  );
}
