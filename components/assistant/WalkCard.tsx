"use client";

/**
 * components/assistant/WalkCard.tsx
 *
 * "Show me around": the homepage, one chapter at a time. A small card says
 * what one is looking at; Next moves the page on. The page stays in use, and
 * scrolling by oneself ends nothing. The keyboard stays on the card.
 */

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { PLAN_CUSTOM_LINE, PLAN_LINE, SEE_SAMPLE } from "../../lib/plan";
import { CHAPTERS, type ChapterId } from "../marketing/chapters/chapters";
import { flyTo } from "../marketing/light/scroll";

/** What each stop is for. The names are the chapters' own. */
const ABOUT: Record<ChapterId, string> = {
  "our-purpose": "What Evalative is for: three questions every agency hears, and how your agents answer them.",
  dashboard: "Five pages of the sample dashboard, from today's list to the presentation for your client. It opens without an account, and you can type in your own figures.",
  flight: "A house whose front door opens while you scroll. Press it to fly through a furnished home in 3D. The home and the prices on the furniture are samples.",
  agency: "Your agents share clients, listings and valuations, and your presentations and reports carry your agency's name and logo.",
  pricing: `One plan: ${PLAN_LINE}. ${PLAN_CUSTOM_LINE}. To start, book a demo.`,
  faq: "The questions agents ask most. For anything else, press the speech bubble.",
};

export interface WalkCardProps {
  onClose: () => void;
}

export default function WalkCard({ onClose }: WalkCardProps) {
  const [at, setAt] = useState(0);
  const card = useRef<HTMLElement>(null);
  const chapter = CHAPTERS[at];
  const isLast = at === CHAPTERS.length - 1;

  useEffect(() => {
    card.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const section = document.getElementById(CHAPTERS[at].id);
    if (section) void flyTo(section, 0);
  }, [at]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !document.querySelector('dialog[open], [aria-modal="true"]')) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <section ref={card} className="ask-walk" aria-label="Guided walk" tabIndex={-1}>
      <div className="ask-walk__head">
        <p className="ask-walk__count">
          Step {at + 1} of {CHAPTERS.length}
        </p>
        <button type="button" className="ask-text" onClick={onClose}>
          {isLast ? "Close" : "Stop"}
        </button>
      </div>
      <div role="status">
        <p className="ask-walk__name">{chapter.name}</p>
        <p className="ask-walk__text">{ABOUT[chapter.id]}</p>
      </div>
      <div className="ask-walk__moves">
        {at > 0 && (
          <button type="button" className="ask-second" onClick={() => setAt(at - 1)}>
            Back
          </button>
        )}
        {isLast ? (
          <Link href={SEE_SAMPLE.href} className="ask-main">
            {SEE_SAMPLE.label}
          </Link>
        ) : (
          <button type="button" className="ask-main" onClick={() => setAt(at + 1)}>
            Next
          </button>
        )}
      </div>
    </section>
  );
}
