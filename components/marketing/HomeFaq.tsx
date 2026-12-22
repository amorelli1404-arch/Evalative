"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { useSeen } from "./cards/useSeen";
import { StatusTag } from "./ui";
import { motionAllowed, ScrollTrigger } from "./motion/gsap";
import { COMING_NEXT, ROADMAP_UPDATED, WORKS_TODAY, type RoadmapItem } from "./roadmapData";
import "./dawn.css";

/**
 * components/marketing/HomeFaq.tsx
 *
 * The body of chapter 07 "FAQ" (build-spec §1, §6 WP-E). The chapter
 * wrapper (chapters/ChFaq.tsx) supplies the section, the h2, the photo at
 * first light and the closing scene; this renders the questions.
 *
 * They are index cards in the drawer of a card catalogue (dawn.css). Each
 * card is a native <details>, so it works without JavaScript, with every
 * screen reader and with find in page. The subject tabs are decoration: the
 * question says the same in words.
 *
 * The trust questions are answered plainly (design brief §2.13, fixes C14 to
 * C16). Future features are worded as future: the validator, the language
 * model and the data sources are not live yet.
 *
 * The first item, "What works today, and what's next?", replaces the old
 * Roadmap section. It renders WORKS_TODAY and COMING_NEXT from
 * roadmapData.ts (never typed twice) with the "Updated" stamp. Anchors:
 * #works-today on the <details>, plus the alias #roadmap just before it so
 * old /#roadmap links still land somewhere true. When the URL hash is
 * either of them, or a link to either is clicked, a script opens it.
 *
 * Motion: the drawer is pulled open once, when it is seen. When a card is
 * opened or closed, the ones in front of it slide along the drawer from
 * where they stood. Reduced motion, the failsafe or no JS: open and still.
 */
const QA = [
  {
    tab: "Appraisal",
    q: "Is this an appraisal?",
    a: "No. Evalative gives estimates and scenario math, not an appraisal by a licensed appraiser, and not financial, legal or tax advice. Check big decisions with a licensed professional.",
  },
  {
    tab: "Accuracy",
    q: "How accurate is it?",
    a: "We haven't published an accuracy test yet, so we won't quote a figure. The first test compares predictions with about 50 real sales; we'll describe the method before we run it and publish the results whatever they show.",
  },
  {
    tab: "AI",
    q: "Does AI make up the numbers?",
    a: "No. Formulas compute every number. In the live version a language model will only write the card around them, and a validator will check that every number in the text matches the formulas. Today's demo doesn't use a language model at all; it uses plain templates.",
  },
  {
    tab: "Data",
    q: "Where does the data come from?",
    a: "The planned sources are public US data: FRED, Zillow Research, the Redfin Data Center, the Bureau of Labor Statistics and the Census Bureau. None is connected yet, so the demo runs on a fixed sample home.",
  },
  {
    tab: "Money",
    q: "How does Evalative make money?",
    a: "From subscriptions, once paid plans open. We don't sell homes, loans or renovations, and we don't take commissions or referral fees.",
  },
  {
    tab: "Thin data",
    q: "What does \u201cnot enough data\u201d mean?",
    a: "It's designed so that, when there isn't enough recent local data to support a number we'd stand behind, the card will say so instead of guessing. That check isn't built yet; today's demo runs on a fixed sample home.",
  },
  {
    tab: "Payments",
    q: "Can I pay for Pro or Max today?",
    a: "Not yet. Payments aren't live, so nothing is charged. You can explore the sample Pro and Max dashboards, and join the waitlist when it opens.",
  },
  {
    tab: "Refinance",
    q: "When is Refinance coming?",
    a: "It's planned, and it's last in our build order. We'll list it under \u201cWorks today\u201d once you can actually use it.",
  },
];

const WORKS_TODAY_ID = "works-today";
const WORKS_TODAY_HASHES = new Set(["#works-today", "#roadmap"]);
const COUNT = QA.length + 1;

/** One card. `place` counts from the back of the drawer; the tabs stand in three staggered places. */
function Card({ place, tab, question, id, children }: { place: number; tab: string; question: ReactNode; id?: string; children: ReactNode }) {
  return (
    <div className="drawer__slot" data-slide="" style={{ "--i": place } as CSSProperties}>
      <details id={id} className="paper drawer__card mk-faq" data-lit="">
        <summary>
          <span aria-hidden="true" className="drawer__tab" style={{ "--at": [2, 1, 0][place % 3] } as CSSProperties}>
            {tab}
          </span>
          <span className="drawer__line">
            <span className="drawer__question">{question}</span>
            <svg aria-hidden="true" viewBox="0 0 20 20" className="drawer__mark" fill="none" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="m4 7.5 6 6 6-6" />
            </svg>
          </span>
        </summary>
        <div className="drawer__answer">
          <hr className="groove" />
          {children}
        </div>
      </details>
    </div>
  );
}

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

const SLIDE = { duration: 420, easing: "cubic-bezier(0.23, 1, 0.32, 1)" } as const;

/**
 * Called on the click that opens or closes a card, before the browser acts on
 * it: everything in front of the card then slides from where it stood. The
 * layout changes once; only transforms move.
 */
function slideAlong(drawer: HTMLElement) {
  if (!motionAllowed()) return;
  // In the order of the page: the cards, the front of the drawer, the closing words.
  const parts = Array.from((drawer.closest("section") ?? drawer).querySelectorAll<HTMLElement>("[data-slide]"));
  const box = drawer.querySelector<HTMLElement>(".drawer__box");
  if (!box || !box.animate) return;
  const top = (el: HTMLElement) => el.getBoundingClientRect().top;
  const from = parts.map(top);
  const deep = box.getBoundingClientRect().height;
  requestAnimationFrame(() => {
    // Take over from a slide that is still under way.
    drawer.parentElement?.getAnimations({ subtree: true }).forEach((a) => a.id === "slide" && a.cancel());
    parts.forEach((el) => el.getAnimations().forEach((a) => a.id === "slide" && a.cancel()));
    const gaps = parts.map(top).map((to, i) => from[i] - to);
    if (gaps.every((gap) => Math.abs(gap) < 0.5)) return;
    parts.forEach((el, i) => {
      el.animate([{ transform: `translateY(${gaps[i]}px)` }, { transform: "none" }], { ...SLIDE, id: "slide" });
      // A closed card is short at once: its sheet fills the gap until the next one is back.
      const bare = (gaps[i + 1] ?? 0) - gaps[i];
      const card = el.querySelector<HTMLElement>(":scope > .drawer__card");
      if (!card || bare < 0.5) return;
      card.style.setProperty("--sheet", `${bare}px`);
      card.animate([{ transform: "scaleY(1)" }, { transform: "scaleY(0)" }], { ...SLIDE, id: "slide", pseudoElement: "::before" });
    });
    box.animate([{ transform: `scaleY(${deep / box.offsetHeight})` }, { transform: "none" }], { ...SLIDE, id: "slide" });
  });
}

export default function HomeFaq({ className = "" }: { className?: string }) {
  const rootRef = useRef<HTMLDivElement>(null);
  useSeen(rootRef);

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

  useEffect(() => {
    const drawer = rootRef.current;
    if (!drawer) return;
    // However a card was opened, what follows on the page has moved (toggle does not bubble).
    let timer = 0;
    const onToggle = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => ScrollTrigger.refresh(), 500);
    };
    const onClick = (e: MouseEvent) => {
      if (e.target instanceof Element && e.target.closest("summary")) slideAlong(drawer);
    };
    drawer.addEventListener("toggle", onToggle, true);
    drawer.addEventListener("click", onClick);
    return () => {
      window.clearTimeout(timer);
      drawer.removeEventListener("toggle", onToggle, true);
      drawer.removeEventListener("click", onClick);
    };
  }, []);

  return (
    <div ref={rootRef} className={`drawer ${className}`} style={{ "--n": COUNT } as CSSProperties}>
      <div aria-hidden="true" className="drawer__box" />
      <div className="drawer__cards">
        {/* Alias for old /#roadmap links. Outside the <details> so it has a box to scroll to while closed. */}
        <span id="roadmap" aria-hidden="true" className="block h-0" />
        <Card place={0} tab="Today" id={WORKS_TODAY_ID} question={<>What works today, and what&apos;s next?</>}>
          <p>
            Evalative is a working prototype. Here is what you can use today and what we&apos;re building next. Nothing moves
            to &ldquo;Works today&rdquo; until you can actually use it.
          </p>
          <div className="today">
            <StatusList id="works-today-now" heading="Works today" tone="live" items={WORKS_TODAY} />
            <StatusList id="works-today-next" heading="Coming next" tone="soon" items={COMING_NEXT} />
          </div>
          <p className="today__date">Updated {ROADMAP_UPDATED}</p>
        </Card>
        {QA.map((item, i) => (
          <Card key={item.q} place={i + 1} tab={item.tab} question={item.q}>
            <p>{item.a}</p>
          </Card>
        ))}
      </div>
      <div className="drawer__front" data-slide="">
        <span className="drawer__plate">
          <Link href="/faq" className="drawer__label">
            <span>More questions</span>
          </Link>
        </span>
        <span aria-hidden="true" className="drawer__pull" />
      </div>
    </div>
  );
}
