"use client";

import { useCallback, useEffect, useRef, useState, type ComponentType } from "react";
import { rememberInvite } from "../../../lib/firstVisit";
import { scrollToChapter } from "../ProgressRail";
import { workingStore } from "./browserStore";
import { returnFocus } from "./focus";
import Invitation from "./Invitation";
import { TOUR_EVENT, loadTour } from "./openTour";
import "./quick-tour.css";

/**
 * components/marketing/quick-tour/QuickTour.tsx
 *
 * The homepage's quick tour: the invitation for people who are here for the
 * first time, and the dialog, which is fetched when somebody opens it. It
 * waits for openTour(), whichever control calls it. Whoever has opened the
 * tour once is not invited again, on the website or in the dashboard
 * (lib/firstVisit.ts).
 */

type Tour = ComponentType<{ onClose: () => void }>;

/** In a browser without the dialog element, or offline, the chapter about the dashboard says the same. */
const readInstead = () => void scrollToChapter("dashboard");

export default function QuickTour() {
  const [Dialog, setDialog] = useState<Tour | null>(null);
  const [isAnswered, setIsAnswered] = useState(false);
  const opener = useRef<HTMLElement | null>(null);

  useEffect(() => {
    let isHere = true;
    const open = (event: Event) => {
      opener.current = (event as CustomEvent<HTMLElement>).detail;
      setIsAnswered(true);
      const store = workingStore();
      if (store) rememberInvite(store, "started");
      if (typeof HTMLDialogElement === "undefined") return readInstead();
      loadTour().then((tour) => isHere && setDialog(() => tour.default), readInstead);
    };
    window.addEventListener(TOUR_EVENT, open);
    return () => {
      isHere = false;
      window.removeEventListener(TOUR_EVENT, open);
    };
  }, []);

  const close = useCallback(() => {
    setDialog(null);
    returnFocus(opener.current);
  }, []);

  return (
    <>
      <Invitation isAnswered={isAnswered} onAnswer={() => setIsAnswered(true)} />
      {Dialog && <Dialog onClose={close} />}
    </>
  );
}
