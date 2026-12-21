"use client";

import { useRef, type MouseEvent, type ReactNode } from "react";
import { MARKETING_COLORS as C, MARKETING_FONT as F } from "./tokens";
import type { HeroDecision } from "./Hero";
import ChapterPhoto from "./chapters/ChapterPhoto";
import type { PhotoKey } from "./chapters/photos";
import StickySteps, { type StickyStep } from "./motion/StickySteps";
import { gsap, isRendered, markMotionDone, ScrollTrigger, useMotionPattern } from "./motion/gsap";
import { cappedStagger, DIST, EASE, SCROLL } from "./motion/tokens";
import { buttonProps, Lede, StatusTag } from "./ui";

/**
 * components/marketing/DecisionGrid.tsx
 *
 * Body of chapter 02 "Choose your decision" (the chapter frame and opener
 * live in chapters/ChDecisions.tsx). The four decisions Evalative is built
 * for (design brief §2.5), as a sticky photo scene (build-spec §1.1
 * "sticky", §3.4 StickySteps):
 *
 * - Desktop (>=1024px, with JS): a sticky photo panel in columns 1-6 swaps
 *   kitchen -> farmhouse -> living room -> an ink "Coming soon" panel as
 *   the rows A-D in columns 7-12 cross the 55% line. The active row gets
 *   the gold rule and a filled letter badge; text is never dimmed (D9).
 * - Mobile, and every width without JS: no sticky panel; each row shows its
 *   own photo above it (R14). Row text rises in on mobile only (StaggerRise
 *   parameters); on desktop the photo swap is the one moving thing.
 * - Reduced motion / failsafe: same layout, 150ms opacity swap (D14).
 *
 * Labels are A-D (mono) so "01" always means a chapter. Refinance is not
 * built yet: it is labelled "Coming soon", says what it will do in the
 * future tense and has no "Try this decision". Inputs the demo engine holds
 * fixed (local trend, appreciation) say so in the row.
 *
 * "Try this decision" is a real link to /?decision=…#demo (works without
 * JS, and opens the prefilled demo in a new tab); with `onTryDecision` the
 * click is handled in place: the wrapper prefills the demo, scrolls to the
 * demo card and focus lands on its first answer.
 *
 * Every photo is an illustrative photo, never the sample home; the stage
 * is aria-hidden and every fact in it is also in the row text.
 */

interface Decision {
  id: string;
  letter: string;
  /** Decision handed to the demo. Absent = not built yet. */
  goal?: HeroDecision;
  /** Short name for the photo chip ("Illustrative photo · …"). */
  short: string;
  question: string;
  weighs?: string;
  gets?: string;
  /** Not built yet. Replaces "It weighs" / "You get". */
  soonText?: string;
  photo?: PhotoKey;
}

const DECISIONS: Decision[] = [
  {
    id: "renovate",
    letter: "A",
    goal: "renovation_evaluation",
    short: "Renovate or wait",
    question: "Renovate now, or wait?",
    weighs: "Project cost, the share of cost a project typically recovers, your local price trend (a fixed sample value in the demo).",
    gets: "Value added vs. cost, and a go / wait / skip verdict.",
    photo: "kitchen",
  },
  {
    id: "sell",
    letter: "B",
    goal: "sell_vs_rent",
    short: "Sell or rent it out",
    question: "Sell, or rent it out?",
    weighs: "Sale proceeds after selling costs, rent after expenses, local appreciation (a fixed sample value in the demo), your time horizon.",
    gets: "Which path leaves you further ahead, and by how much.",
    photo: "farmhouse",
  },
  {
    id: "buy",
    letter: "C",
    goal: "rent_vs_buy",
    short: "Keep renting or buy",
    question: "Keep renting, or buy?",
    weighs: "Rent, purchase price, rate, down payment, taxes, insurance, upkeep, selling costs later.",
    gets: "Which costs less over your horizon, and by how much.",
    photo: "living",
  },
  {
    id: "refinance",
    letter: "D",
    short: "Refinance",
    question: "Refinance, or keep my rate?",
    soonText: "Planned. It will compare your current loan with a new one, closing costs included.",
  },
];

const label = { fontFamily: F.mono, fontSize: "12px", fontWeight: 500, letterSpacing: "0.08em", textTransform: "uppercase" as const, color: C.inkMuted };

const chipStyle = {
  fontFamily: F.mono,
  fontWeight: 500,
  fontSize: "12px",
  letterSpacing: "0.06em",
  lineHeight: 1.4,
  textTransform: "uppercase" as const,
  color: C.onDark,
  backgroundColor: "rgba(26,26,26,0.82)",
  borderRadius: 2,
  padding: "3px 8px",
};

const photoChip = (d: Decision) => `Illustrative photo \u00b7 ${d.short}`;

/** Refinance has no photo: an ink panel that says it is coming. Decorative (aria-hidden by its container); the row says the same. */
function ComingSoonPanel({ className = "" }: { className?: string }) {
  return (
    // Its own line, not the row's question again (the row beside it already asks it).
    // Wording matches the FAQ: Refinance is planned and last in the build order.
    <div className={`flex flex-col items-start justify-end gap-4 p-8 lg:justify-center lg:p-12 ${className}`} style={{ backgroundColor: C.navy }}>
      <StatusTag tone="soon" onDark>
        Coming soon
      </StatusTag>
      <p
        style={{
          fontFamily: F.display,
          fontWeight: 500,
          fontSize: "clamp(1.625rem, 1.2rem + 1.4vw, 2.5rem)",
          lineHeight: 1.12,
          letterSpacing: "-0.01em",
          color: C.onDark,
          textWrap: "balance",
          maxWidth: "16ch",
        }}
      >
        Planned. Last in our build order.
      </p>
    </div>
  );
}

const demoHref = (goal: HeroDecision) => `/?decision=${goal}#demo`;

function DecisionRow({ d, onTry }: { d: Decision; onTry?: (goal: HeroDecision) => void }) {
  const soon = !d.goal;
  const headingId = `decision-${d.id}-question`;
  const handleTry = (e: MouseEvent<HTMLAnchorElement>) => {
    if (!onTry || !d.goal) return;
    // Plain left click only; modified clicks keep the link's own behaviour (new tab with the decision prefilled).
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    onTry(d.goal);
  };
  const btn = buttonProps("ink");

  return (
    <div data-decision-row={d.id} className="py-2">
      {soon ? (
        <div className="mb-4">
          <StatusTag tone="soon">Coming soon</StatusTag>
        </div>
      ) : null}
      <h3
        id={headingId}
        style={{ fontFamily: F.display, fontSize: "clamp(1.5rem, 1.3rem + 0.6vw, 1.75rem)", fontWeight: 600, lineHeight: 1.2, color: soon ? C.inkMuted : C.ink, textWrap: "balance" }}
      >
        {d.question}
      </h3>

      {soon ? (
        <p className="mt-4 max-w-[52ch]" style={{ fontFamily: F.sans, fontSize: "15px", lineHeight: 1.6, color: C.inkMuted }}>
          {d.soonText}
        </p>
      ) : (
        <>
          <dl className="mt-5 max-w-[52ch]">
            <dt style={label}>It weighs</dt>
            <dd className="mt-1.5" style={{ fontFamily: F.sans, fontSize: "15px", lineHeight: 1.6, color: C.inkMuted }}>
              {d.weighs}
            </dd>
            <dt className="mt-5 pt-4" style={{ ...label, borderTop: `1px dashed ${C.hairlineOnLight}` }}>
              You get
            </dt>
            <dd className="mt-1.5" style={{ fontFamily: F.mono, fontSize: "13px", lineHeight: 1.5, color: C.ink }}>
              {d.gets}
            </dd>
          </dl>
          {d.goal ? (
            <a href={demoHref(d.goal)} onClick={handleTry} className={`${btn.className} mt-7`} style={btn.style}>
              Try this decision
              <span className="sr-only">: {d.short}</span>
            </a>
          ) : null}
        </>
      )}
    </div>
  );
}

export interface DecisionGridProps {
  /** Prefill the demo with this decision, scroll to the demo card and focus it (HomePageContent). */
  onTryDecision?: (goal: HeroDecision) => void;
  /** The chapter opener, rendered above the rows in the right-hand column. */
  intro?: ReactNode;
}

export default function DecisionGrid({ onTryDecision, intro }: DecisionGridProps) {
  const rootRef = useRef<HTMLDivElement>(null);

  // Row text rises in on mobile only (build-spec §3.4 StaggerRise: "01 rows
  // (mobile)"); from 1024px the sticky photo swap is the motion, so rows are
  // marked finished at once. Reduced motion / failsafe / no JS: final state.
  useMotionPattern(rootRef, ({ mobile }) => {
    const root = rootRef.current;
    if (!root) return;
    const all = Array.from(root.querySelectorAll<HTMLElement>("[data-rise][data-decision-rise]:not([data-motion-done])"));
    markMotionDone(all.filter((el) => !isRendered(el)));
    const items = all.filter(isRendered);
    if (!items.length) return;
    if (window.matchMedia("(min-width: 1024px)").matches) {
      markMotionDone(items);
      return;
    }
    const distance = mobile ? DIST.rise[1] : DIST.rise[0];
    ScrollTrigger.batch(items, {
      start: SCROLL.mediaStart,
      once: true,
      onEnter: (entered) => {
        // Rows finished early by keyboard focus (motion/gsap.ts) are not replayed.
        const batch = (entered as Element[]).filter((el) => !el.hasAttribute("data-motion-done"));
        if (!batch.length) return;
        // opacity, never autoAlpha: visibility:hidden would drop the rows' "Try this decision"
        // links from the Tab order and the accessibility tree until scrolled to.
        gsap.fromTo(
          batch,
          { opacity: 0, y: distance },
          {
            opacity: 1,
            y: 0,
            duration: 0.8,
            ease: EASE.enter.gsap,
            stagger: cappedStagger(),
            overwrite: true,
            onComplete() {
              gsap.set(batch, { clearProps: "transform,opacity" });
              markMotionDone(batch);
            },
          },
        );
      },
    });
  });

  const steps: StickyStep[] = DECISIONS.map((d) => ({
    id: d.id,
    badge: d.letter,
    stage: d.photo ? <ChapterPhoto photo={d.photo} variant="sticky" caption={null} /> : <ComingSoonPanel className="absolute inset-0" />,
    inline: d.photo ? (
      <ChapterPhoto photo={d.photo} variant="row" caption={photoChip(d)} />
    ) : (
      <div aria-hidden="true">
        <ComingSoonPanel className="aspect-[16/9] w-full justify-end" />
      </div>
    ),
    content: (
      <div data-rise="" data-decision-rise="">
        <DecisionRow d={d} onTry={onTryDecision} />
      </div>
    ),
  }));

  return (
    <div ref={rootRef}>
      <StickySteps
        steps={steps}
        intro={
          <div className="pb-12 lg:[html.js_&]:pb-0">
            {intro}
            {/* The old section headline ("One method. Four of the biggest calls…") is not repeated as an h3:
                the promise line above already says it, and 02 must scroll through in about 3 viewports. */}
            <Lede className="mt-8 max-w-[52ch]">
              Each decision has its own formulas. Answer a few plain questions and the verdict comes back in the same four-part
              format. Today the demo runs on a sample home.
            </Lede>
          </div>
        }
        stageOverlay={(active) => {
          const d = DECISIONS[active];
          return d?.photo ? (
            <span className="absolute bottom-3 left-3" style={chipStyle}>
              {photoChip(d)}
            </span>
          ) : null;
        }}
        // No JS: the mobile pattern at every width, kept to a readable column (4:5 photos stay under a viewport tall).
        rowsClassName="min-w-0 [html:not(.js)_&]:max-w-[600px]"
        // Desktop with JS: rows A-C keep 70svh each; the Refinance row only holds a short "Coming soon" note, so it
        // gets 45svh. That keeps 02 near the ≤ 3-viewport budget at 1440×900 (build-spec §1.1, §7.1).
        listClassName="flex flex-col gap-16 lg:[html.js_&]:gap-0 lg:[html.js_&>li:last-child]:min-h-[45svh]"
      />
    </div>
  );
}
