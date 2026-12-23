"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { useSeen } from "./cards/useSeen";
import Question from "./closing/Question";
import { useFolds } from "./closing/useFolds";
import { COMING_NEXT, ROADMAP_UPDATED, WORKS_TODAY, type RoadmapItem } from "./roadmapData";
import { StatusTag } from "./ui";
import "./faq.css";

/**
 * components/marketing/HomeFaq.tsx
 *
 * The questions of chapter 06 "FAQ" (chapters/ChFaq.tsx supplies the section,
 * the h2 and the night around it): a list between hairlines, each
 * question a native <details> (closing/Question.tsx).
 *
 * The trust questions are answered plainly (design brief §2.13, fixes C14 to
 * C16), in the same words as /faq (page/faq/questions.ts). Future features are
 * worded as future: the data sources are not connected yet.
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
    a: "No. Evalative gives you estimates to help you think a decision through. It isn't an appraisal by a licensed appraiser, and it isn't financial, legal or tax advice. Check big decisions with a licensed professional.",
  },
  {
    q: "How accurate is it?",
    a: "We don't know yet, so we won't quote a figure. Once real market data is connected, we plan to compare our results with real home sales, explain how we did it, and publish what we find, whatever it shows.",
  },
  {
    q: "Does AI make up the numbers?",
    a: "No. The answers come from formulas, and neither the demo nor the sample dashboards use AI. Later, AI may help put a result into words. If it does, we'll check the dollar amounts and percentages it writes against our own.",
  },
  {
    q: "Where does the data come from?",
    a: "Today, from a sample home or from numbers you type in. Later, RentCast, a US property data company, will supply home details, estimated values and rents. Mortgage rates will come from Freddie Mac. Price trends, building costs, flood zones and most neighborhood facts will come from US government agencies. None of this is connected yet.",
  },
  {
    q: "How does Evalative make money?",
    a: "From subscriptions, once Pro and Max open. We don't sell homes, loans or renovations, and we don't take commissions or referral fees.",
  },
  {
    q: "What does \u201cnot enough data\u201d mean?",
    a: "It means a figure we need is missing, such as the home's value or the rent. We'd rather say so than guess. The demo always has an answer, because its sample home has every figure filled in.",
  },
  {
    q: "Can I pay for Pro or Max today?",
    a: "Not yet, so nothing is charged. In the meantime you can open the sample Pro and Max dashboards for free, without an account.",
  },
  {
    q: "Can I check a refinance?",
    a: "Yes, in the sample Max dashboard. Enter what you still owe, your current rate, and the new rate and fees a lender offered you. It isn't in the quick demo yet, and it doesn't look up today's mortgage rates.",
  },
];

const WORKS_TODAY_ID = "works-today";
const WORKS_TODAY_HASHES = new Set(["#works-today", "#roadmap"]);

function StatusList({ id, heading, tone, items }: { id: string; heading: string; tone: "live" | "soon"; items: RoadmapItem[] }) {
  return (
    <div>
      {/* The status tag is the list's heading ("Works today" / "Coming next"). */}
      <h3 id={id}>
        <StatusTag tone={tone} onDark>{heading}</StatusTag>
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
            Evalative is a working prototype. Here is what you can use today and what we plan to add. We only list something under
            &ldquo;Works today&rdquo; once you can use it yourself.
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
