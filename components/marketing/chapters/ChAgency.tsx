"use client";

// components/marketing/chapters/ChAgency.tsx
//
// Chapter "For your whole agency".
//
//   ChapterFrame #agency (ink, mk-focus-dark)
//     the opening screen: Long Beach at dusk (DuskPhoto), low on it the
//       chapter's name, its promise and two facts about Evalative
//     on the ground below it (.weighs): what the agency shares, one row each
//
// Look: ../independence.css, named after the photo's first chapter.

import { useRef } from "react";
import DuskPhoto from "../independence/DuskPhoto";
import Facts from "../independence/Facts";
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
    title: "One pipeline",
    text: "Every client and every listing in one place, with the next task and the days on market. Each agent has a login, and all of you see the same records.",
  },
  {
    title: "Your own market figures",
    text: "Import the sales from your MLS export and get the median price, price per square foot and days on market. Each figure names its source and its dates.",
  },
  {
    title: "Buyers who invest",
    text: "The Deal Analyzer works out the cap rate and the cash flow and compares scenarios. Your client gets an investor report.",
  },
  {
    title: "Reports in your name",
    text: "Your agency\u2019s name and logo, set once and printed on the presentations and reports you give your clients. Each agent can add their own contact details.",
  },
  {
    title: "Send the presentation as a link",
    text: "Your client opens it in a browser, with no account. You choose when it expires and can turn it off any time.",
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
