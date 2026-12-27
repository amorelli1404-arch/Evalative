"use client";

// components/marketing/chapters/ChIndependence.tsx
//
// Chapter 01 "About Evalative": everything one needs to know, in the order one
// asks it.
//
//   ChapterFrame #independence (ink, mk-focus-dark)
//     the opening screen: Long Beach at dusk (DuskPhoto), low on it the
//       chapter's name, what Evalative does in large letters and in three
//       short sentences, and what it takes for that: $0 (Facts)
//     on the ground below it (.weighs):
//       ValueProps  what sets it apart, and who it is for
//       Steps       how it works, in three steps (inner id "how-it-works")
//       Trust       why to trust an answer, with a table in a fold
//                   (ComparisonMatrix, inner id "compare")
//
// The statement is the picture's one large line, so the h2 stays small here
// (independence.css).

import ChapterFrame from "./ChapterFrame";
import ChapterIntro from "./ChapterIntro";
import { getChapter } from "./chapters";
import DuskPhoto from "../independence/DuskPhoto";
import Facts from "../independence/Facts";
import Steps from "../independence/Steps";
import Trust from "../independence/Trust";
import LineReveal from "../motion/LineReveal";
import ValueProps from "../ValueProps";
import "../independence.css";

export default function ChIndependence() {
  return (
    // chapter--photo without a backdrop prop: the photo belongs to the first screen only.
    <ChapterFrame id="independence" className="chapter--photo">
      {/* data-clear-photo: the progress rail stands on a photo here (ProgressRail.tsx). */}
      <div className="stand" data-clear-photo="">
        <DuskPhoto />
        <div className="stand__text">
          <div className="wrap">
            <ChapterIntro id="independence" promise={null} className="stand__intro">
              <h3 id="independence-statement" className="title stand__words">
                <LineReveal text="Evalative helps you decide what to do with your home." start="top 88%" />
              </h3>
              <p data-rise="intro" className="lede">
                {getChapter("independence").promise}
              </p>
            </ChapterIntro>
            <Facts />
          </div>
        </div>
      </div>
      <div className="wrap weighs">
        <ValueProps />
        <Steps />
        <Trust />
      </div>
    </ChapterFrame>
  );
}
