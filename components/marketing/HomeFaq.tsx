"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { useSeen } from "./cards/useSeen";
import Question from "./closing/Question";
import { useFolds } from "./closing/useFolds";
import { COMING_NEXT, ROADMAP_UPDATED, WORKS_TODAY, type RoadmapItem } from "./roadmapData";
import { StatusTag } from "./ui";
import "./dawn.css";

/**
 * components/marketing/HomeFaq.tsx
 *
 * The questions of chapter 07 "FAQ" (chapters/ChFaq.tsx supplies the section,
 * the h2, the sky and the closing scene): a list between hairlines, each
 * question a native <details> (closing/Question.tsx).
 *
 * The trust questions are answered plainly (design brief §2.13, fixes C14 to
 * C16). Future features are worded as future: the validator, the language
 * model and the data sources are not live yet.
 *
 * The first item, "What works today, and what's next?", is the
 * site's roadmap. It renders WORKS_TODAY and COMING_NEXT from
 * roadmapData.ts (never typed twice) with the "Updated" stamp. Anchors:
 * #works-today on the <details>, plus the alias #roadmap just before it so
 * old /#roadmap links still land somewhere true. When the URL hash is
 * either of them, or a link to either is clicked, a script opens it.
 *
 * Motion: the list comes up once, when it is seen; answers open and shut
 * smoothly (useFolds). Reduced motion, the failsafe or no JS: still.
 */
const QA = [
  {
    q: "Is this an appraisal?",
    a: "No. Evalative gives estimates and scenario math, not an appraisal by a licensed appraiser, and not financial, legal or tax advice. Check big decisions with a licensed professional.",
  },
  {
    q: "How accurate is it?",
    a: "We haven't published an accuracy test yet, so we won't quote a figure. The first test compares predictions with about 50 real sales; we'll describe the method before we run it and publish the results whatever they show.",
  },
  {
    q: "Does AI make up the numbers?",
    a: "No. Formulas compute every number. In the live version a language model will only write the card around them, and a validator will check that every number in the text matches the formulas. Today's demo doesn't use a language model at all; it uses plain templates.",
  },
  {
    q: "Where does the data come from?",
    a: "The planned sources are public US data: FRED, Zillow Research, the Redfin Data Center, the Bureau of Labor Statistics and the Census Bureau. None is connected yet, so the demo runs on a fixed sample home.",
  },
  {
    q: "How does Evalative make money?",
    a: "From subscriptions, once paid plans open. We don't sell homes, loans or renovations, and we don't take commissions or referral fees.",
  },
  {
    q: "What does \u201cnot enough data\u201d mean?",
    a: "It's designed so that, when there isn't enough recent local data to support a number we'd stand behind, the card will say so instead of guessing. That check isn't built yet; today's demo runs on a fixed sample home.",
  },
  {
    q: "Can I pay for Pro or Max today?",
    a: "Not yet. Payments aren't live, so nothing is charged. You can explore the sample Pro and Max dashboards, and join the waitlist when it opens.",
  },
  {
    q: "When is Refinance coming?",
    a: "It's planned, and it's last in our build order. The sample Max dashboard has an early calculator that runs on sample figures or numbers you type in; it doesn't use live mortgage rates.",
  },
];

const WORKS_TODAY_ID = "works-today";
const WORKS_TODAY_HASHES = new Set(["#works-today", "#roadmap"]);

function StatusList({ id, heading, tone, items }: { id: string; heading: string; tone: "live" | "soon"; items: RoadmapItem[] }) {
  return (
    <div>
      {/* The status tag is the list's heading ("Works today" / "Coming next"). */}
      <h3 id={id}>
        <StatusTag tone={tone}>{heading}</StatusTag>
      </h3>
      <ul aria-labelledby={id}>
        {items.map((item) => (
          <li key={item.title}>
            <b>{item.title}</b>
            {item.body}
            {item.href && item.linkLabel ? (
              <>
                <br />
                {/* Plain <a> on purpose: /tours must be a hard navigation, and the hash links stay on this page. */}
                <a href={item.href}>{item.linkLabel}</a>
              </>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function HomeFaq({ className = "" }: { className?: string }) {
  const rootRef = useRef<HTMLDivElement>(null);
  useSeen(rootRef, 0.2);
  useFolds(rootRef);

  // Open "What works today" for #works-today and the #roadmap alias: on
  // load, on hash changes, and on clicks of links to either (a click on a
  // link to the current hash fires no hashchange).
  useEffect(() => {
    const open = () => {
      const el = document.getElementById(WORKS_TODAY_ID);
      if (el instanceof HTMLDetailsElement && !el.open) el.open = true;
    };
    const fromHash = () => {
      if (WORKS_TODAY_HASHES.has(window.location.hash)) open();
    };
    const onClick = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!target) return;
      const href = target.getAttribute("href") ?? "";
      const hash = href.slice(href.indexOf("#"));
      if (href.includes("#") && WORKS_TODAY_HASHES.has(hash)) open();
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("hashchange", fromHash);
      document.removeEventListener("click", onClick, true);
    };
  }, []);

  return (
    <div ref={rootRef} className={`qa ${className}`}>
      {/* Alias for old /#roadmap links. Outside the <details> so it has a box to scroll to while closed. */}
      <span id="roadmap" aria-hidden="true" className="block h-0" />
      <ul>
        <Question id={WORKS_TODAY_ID} question={<>What works today, and what&rsquo;s next?</>}>
          <p>
            Evalative is a working prototype. Here is what you can use today and what we&apos;re building next. Nothing moves
            to &ldquo;Works today&rdquo; until you can actually use it.
          </p>
          <div className="today">
            <StatusList id="works-today-now" heading="Works today" tone="live" items={WORKS_TODAY} />
            <StatusList id="works-today-next" heading="Coming next" tone="soon" items={COMING_NEXT} />
          </div>
          <p className="today__date">Updated {ROADMAP_UPDATED}</p>
        </Question>
        {QA.map((item) => (
          <Question key={item.q} question={item.q}>
            <p>{item.a}</p>
          </Question>
        ))}
      </ul>
      <Link href="/faq" className="text-link qa__more">
        More questions
      </Link>
    </div>
  );
}
