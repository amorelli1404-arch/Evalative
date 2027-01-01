"use client";

// components/marketing/chapters/ChAgency.tsx
//
// Chapter "For your agency".
//
//   ChapterFrame #agency (ink, mk-focus-dark)
//     the opening screen: Long Beach at dusk (DuskPhoto), low on it the
//       chapter's name, its promise and two facts about Evalative
//     on the ground below it (.weighs): what the agency gets, one row each;
//       the last one is a survey and an example of the time saved (TimeBack)
//
// Look: ../independence.css, named after the photo's first chapter.

import { useRef } from "react";
import DuskPhoto from "../independence/DuskPhoto";
import Facts from "../independence/Facts";
import TimeBack from "../independence/TimeBack";
import { useStaggerRise } from "../motion/StaggerRise";
import ChapterFrame from "./ChapterFrame";
import ChapterIntro from "./ChapterIntro";
import "../independence.css";

const PARTS = [
  {
    title: "Unanswered leads move on",
    text: "Leads from your website go to an agent with a timer. If nobody answers in time, the next agent gets it.",
  },
  {
    title: "Your own market figures",
    text: "Import the sales from your MLS export to see the median price, price per square foot and days on market. Each figure names its source and dates. Print them as a one-page market report.",
  },
  {
    title: "Reports in your name",
    text: "Your agency\u2019s name and logo, set once and printed on the presentations and reports you give your clients. Each agent has their own login and can add their own contact details.",
  },
  {
    title: "Your month at a glance",
    text: "As the owner, you see the valuations approved, presentations created and listings won this month. Enter your deals and costs, and you also see what each agent brings in.",
  },
];

function Parts() {
  const ref = useRef<HTMLUListElement>(null);
  useStaggerRise(ref);
  return (
    <ul ref={ref} className="points">
      {PARTS.map(({ title, text }) => (
        <li key={title} data-rise="">
          <h3 className="title title--sm">{title}</h3>
          <p>{text}</p>
        </li>
      ))}
      <TimeBack />
    </ul>
  );
}

export default function ChAgency() {
  return (
    // chapter--photo without a backdrop prop: the photo belongs to the first screen only.
    <ChapterFrame id="agency" className="chapter--photo">
      {/* data-clear-photo: the progress rail stands on a photo here (ProgressRail.tsx). */}
      <div className="stand" data-clear-photo="">
        <DuskPhoto />
        <div className="stand__text">
          <div className="wrap">
            <ChapterIntro id="agency" />
            <Facts />
          </div>
        </div>
      </div>
      <div className="wrap weighs">
        <Parts />
      </div>
    </ChapterFrame>
  );
}
