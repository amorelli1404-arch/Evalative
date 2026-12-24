"use client";

/**
 * components/assistant/WalkCard.tsx
 *
 * "Show me around": the homepage, one part at a time. A small card says
 * what one is looking at; Next moves the page on. The page stays in use, and
 * scrolling by oneself ends nothing. The keyboard stays on the card.
 */

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { goToSection, HOME_STOPS } from "../marketing/sections";
import { leaveErrand, SAMPLE_DASHBOARD } from "./openAssistant";
import { isPlainClick } from "./TopicLinks";

export interface WalkCardProps {
  onClose: () => void;
}

export default function WalkCard({ onClose }: WalkCardProps) {
  const [at, setAt] = useState(0);
  const card = useRef<HTMLElement>(null);
  const stop = HOME_STOPS[at];
  const isLast = at === HOME_STOPS.length - 1;

  useEffect(() => {
    card.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    goToSection(HOME_STOPS[at].id);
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
          Step {at + 1} of {HOME_STOPS.length}
        </p>
        <button type="button" className="ask-text" onClick={onClose}>
          {isLast ? "Close" : "Stop"}
        </button>
      </div>
      <div role="status">
        <p className="ask-walk__name">{stop.name}</p>
        <p className="ask-walk__text">{stop.about}</p>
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
