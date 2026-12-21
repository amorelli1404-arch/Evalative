"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { MARKETING_COLORS as C, MARKETING_FONT as F } from "./tokens";
import { StatusTag } from "./ui";
import { useStaggerRise } from "./motion/StaggerRise";
import { COMING_NEXT, ROADMAP_UPDATED, WORKS_TODAY, type RoadmapItem } from "./roadmapData";

/**
 * components/marketing/HomeFaq.tsx
 *
 * The body of chapter 08 "FAQ" (build-spec §1, §6 WP-E). The chapter
 * wrapper (chapters/ChFaq.tsx) supplies the section, the h2, the sunset
 * band and the closing CTA band; this renders the questions.
 *
 * The trust questions, answered plainly (design brief §2.13, fixes C14 to
 * C16). Native <details> so it works without JavaScript and with every
 * screen reader. Future features are worded as future: the validator,
 * the language model and the data sources are not live yet.
 *
 * The first item, "What works today, and what's next?", replaces the old
 * Roadmap section. It renders WORKS_TODAY and COMING_NEXT from
 * roadmapData.ts (never typed twice) with the "Updated" stamp. Anchors:
 * #works-today on the <details>, plus the alias #roadmap just before it so
 * old /#roadmap links still land somewhere true. When the URL hash is
 * either of them, or a link to either is clicked, a script opens it.
 *
 * Motion: the items rise in as a group (StaggerRise). Reduced motion, the
 * failsafe or no JS: final state.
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
    a: "It's planned, and it's last in our build order. We'll list it under \u201cWorks today\u201d once you can actually use it.",
  },
];

const WORKS_TODAY_ID = "works-today";
const WORKS_TODAY_HASHES = new Set(["#works-today", "#roadmap"]);

const SUMMARY_CLASS =
  "flex min-h-[56px] cursor-pointer list-none items-center justify-between gap-6 py-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1A1A]";
const SUMMARY_STYLE = { fontFamily: F.sans, fontSize: "17px", fontWeight: 600, lineHeight: 1.4, color: C.ink } as const;
const ANSWER_STYLE = { fontFamily: F.sans, fontSize: "16px", lineHeight: 1.65, color: C.inkMuted } as const;

function Chevron() {
  return (
    <svg
      aria-hidden="true"
      width="16"
      height="16"
      viewBox="0 0 16 16"
      className="shrink-0 group-open:rotate-180 motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-[cubic-bezier(0.23,1,0.32,1)]"
    >
      <path d="m3 6 5 5 5-5" fill="none" stroke={C.ink} strokeWidth="1.5" />
    </svg>
  );
}

function StatusList({ id, heading, tone, items }: { id: string; heading: string; tone: "live" | "soon"; items: RoadmapItem[] }) {
  return (
    <div>
      {/* The status tag is the list's heading ("Works today" / "Coming next"). */}
      <h3 id={id} className="pb-3" style={{ borderBottom: `1px solid ${C.ink}` }}>
        <StatusTag tone={tone}>{heading}</StatusTag>
      </h3>
      <ul aria-labelledby={id}>
        {items.map((item) => (
          <li key={item.title} className="py-3" style={{ borderBottom: `1px solid ${C.hairlineOnLight}` }}>
            <span className="block" style={{ fontFamily: F.sans, fontSize: "15px", fontWeight: 600, lineHeight: 1.45, color: C.ink }}>
              {item.title}
            </span>
            <span className="mt-1 block" style={{ fontFamily: F.sans, fontSize: "14px", lineHeight: 1.6, color: C.inkMuted }}>
              {item.body}
            </span>
            {item.href && item.linkLabel ? (
              // Plain <a> on purpose: /tours must be a hard navigation, and the
              // hash links stay on this page.
              <a
                href={item.href}
                className="mt-1 inline-flex min-h-[44px] items-center gap-1 text-[14px] underline underline-offset-2"
                style={{ fontFamily: F.sans, fontWeight: 600, color: C.ink }}
              >
                {item.linkLabel}
                <span aria-hidden="true">&rarr;</span>
              </a>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function HomeFaq({ className = "" }: { className?: string }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const worksTodayRef = useRef<HTMLDetailsElement>(null);
  useStaggerRise(rootRef);

  // Open "What works today" for #works-today and the #roadmap alias: on
  // load, on hash changes, and on clicks of links to either (a click on a
  // link to the current hash fires no hashchange).
  useEffect(() => {
    const open = () => {
      const el = worksTodayRef.current;
      if (el && !el.open) el.open = true;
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
    <div ref={rootRef} className={className}>
      <div style={{ borderTop: `1px solid ${C.ink}` }}>
        {/* Alias for old /#roadmap links. Outside the <details> so it has a box to scroll to while closed. */}
        <span id="roadmap" aria-hidden="true" className="block h-0" />
        <details
          id={WORKS_TODAY_ID}
          ref={worksTodayRef}
          data-rise=""
          className="mk-faq group"
          style={{ borderBottom: `1px solid ${C.hairlineOnLight}` }}
        >
          <summary className={SUMMARY_CLASS} style={SUMMARY_STYLE}>
            What works today, and what&apos;s next?
            <Chevron />
          </summary>
          <div className="pb-8 pr-0 sm:pr-10">
            <p className="max-w-[65ch]" style={ANSWER_STYLE}>
              Evalative is a working prototype. Here is what you can use today and what we&apos;re building next. Nothing
              moves to &ldquo;Works today&rdquo; until you can actually use it.
            </p>
            <div className="mt-6 grid gap-8 md:grid-cols-2 md:gap-10">
              <StatusList id="works-today-now" heading="Works today" tone="live" items={WORKS_TODAY} />
              <StatusList id="works-today-next" heading="Coming next" tone="soon" items={COMING_NEXT} />
            </div>
            <p className="mt-5 uppercase" style={{ fontFamily: F.mono, fontSize: "12px", fontWeight: 500, letterSpacing: "0.08em", color: C.inkMuted }}>
              Updated {ROADMAP_UPDATED}
            </p>
          </div>
        </details>

        {QA.map((item) => (
          <details key={item.q} data-rise="" className="mk-faq group" style={{ borderBottom: `1px solid ${C.hairlineOnLight}` }}>
            <summary className={SUMMARY_CLASS} style={SUMMARY_STYLE}>
              {item.q}
              <Chevron />
            </summary>
            <p className="max-w-[65ch] pb-6 pr-10" style={ANSWER_STYLE}>
              {item.a}
            </p>
          </details>
        ))}
      </div>

      <Link
        href="/faq"
        className="link-sweep mt-8 inline-flex min-h-[44px] items-center text-[15px]"
        style={{ fontFamily: F.sans, fontWeight: 600, color: C.ink }}
      >
        More questions →
      </Link>
    </div>
  );
}
