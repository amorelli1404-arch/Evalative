"use client";

import { useEffect, useRef, useState } from "react";
import { TOUR_INVITE, rememberInvite, shouldInvite } from "../../../lib/firstVisit";
import { workingStore } from "./browserStore";
import { focusReadingPlace } from "./focus";
import { openTour, useWarmTour } from "./openTour";
import { useClearPlace } from "./useClearPlace";

/**
 * components/marketing/quick-tour/Invitation.tsx
 *
 * "New to Evalative? Take a 45-second tour.": one quiet line at the foot of
 * the screen for people who are here for the first time. It is no dialog: it
 * takes no focus and nothing on the page moves for it. useClearPlace.ts
 * decides when there is room; in between it only fades, so its place in the
 * page stays the same. Whoever answers it never sees it again.
 */
interface InvitationProps {
  isAnswered: boolean;
  onAnswer: () => void;
}

export default function Invitation({ isAnswered, onAnswer }: InvitationProps) {
  const [isNew, setIsNew] = useState(false);
  const bar = useRef<HTMLElement>(null);
  const warming = useWarmTour();
  const isAsking = isNew && !isAnswered;
  const isClear = useClearPlace(bar, isAsking);

  // Only the browser knows, so it is asked once the page is there.
  useEffect(() => {
    const store = workingStore();
    setIsNew(store !== null && shouldInvite(store));
  }, []);

  if (!isAsking) return null;

  const dismiss = () => {
    const store = workingStore();
    if (store) rememberInvite(store, "dismissed");
    const hadFocus = bar.current?.contains(document.activeElement);
    onAnswer();
    if (hadFocus) focusReadingPlace();
  };

  return (
    <section ref={bar} aria-label="Take a tour" className="invite no-print mk-focus-dark" data-shown={isClear}>
      <p>
        <strong>{TOUR_INVITE.question}</strong> {TOUR_INVITE.offer}
      </p>
      <div className="invite__answers">
        <button type="button" className="invite__start" {...warming} onClick={(event) => openTour(event.currentTarget)}>
          {TOUR_INVITE.start}
        </button>
        <button type="button" className="invite__dismiss" onClick={dismiss}>
          {TOUR_INVITE.dismiss}
        </button>
      </div>
    </section>
  );
}
