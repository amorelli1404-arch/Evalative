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
import { CHAPTERS, type ChapterId } from "../marketing/chapters/chapters";
import { flyTo } from "../marketing/light/scroll";
import { leaveErrand, SAMPLE_DASHBOARD } from "./openAssistant";
import { isPlainClick } from "./TopicLinks";

/** What each stop is for. The names are the chapters' own. */
const ABOUT: Record<ChapterId, string> = {
  independence: "Who we are: a second opinion on your home. We take no commissions and no referral fees.",
  pricing: "Three plans: Free, Pro and Max. Nothing is charged today, so you can try them all.",
  decisions: "Have a question about a home? Pick it here and see the answer for our sample home.",
  dashboard: "This is the tool itself. It opens without an account, and you can type in your own numbers.",
  flight: "A short flight through a 3D scan of a home. The prices on the furniture are samples.",
  "how-it-works": "You give the numbers, we do the math, and you can see how each answer is made.",
  faq: "The questions people ask most. For anything else, press the speech bubble.",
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
          <Link href={SAMPLE_DASHBOARD} className="ask-main" onClick={(event) => void (isPlainClick(event) && leaveErrand("guide"))}>
            Open the dashboard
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
