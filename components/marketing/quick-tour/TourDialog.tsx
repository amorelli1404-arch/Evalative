"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type RefObject } from "react";
import type { DecisionId } from "../../../lib/decisions";
import { TOUR_STEPS, type TourEdits } from "../../../lib/quickTour";
import { Icon } from "../../dashboard/workspace/icons";
import DashboardLink from "../DashboardLink";
import { decisionHref } from "../dashboard/links";
import { buttonProps } from "../ui";
import { Choices, Explore, Figures, Result } from "./Steps";
import { isField } from "./focus";
import { keepTabInside, useModal } from "./useModal";
import { isStill } from "./useTypedFigures";

/**
 * components/marketing/quick-tour/TourDialog.tsx
 *
 * The tour: a sheet of the cover's dark glass with a small window of the
 * dashboard in it. Four steps, and only the visitor moves between them. What
 * they choose and type on one step is what the next one works with.
 */

const LAST = TOUR_STEPS.length - 1;
const FIGURES_STEP = 1;
const NO_EDITS: Record<DecisionId, TourEdits> = { rent_vs_buy: {}, sell_vs_rent: {}, renovate_vs_sell: {}, refinance: {} };

const stepName = (step: number): string => `Step ${step + 1} of ${TOUR_STEPS.length}`;
/** The second press of a double click: meant for the step before. */
const isEcho = (event: MouseEvent): boolean => event.detail > 1;

/** The visitor's choices, kept for as long as the tour is open. */
function useTour() {
  const [step, setStep] = useState(0);
  const [decision, choose] = useState<DecisionId>("rent_vs_buy");
  const [edits, setEdits] = useState(NO_EDITS);
  const [seen, setSeen] = useState<readonly DecisionId[]>([]);
  const typed = useCallback(() => setSeen((before) => (before.includes(decision) ? before : [...before, decision])), [decision]);
  return {
    step,
    decision,
    choose,
    edits: edits[decision],
    change: (key: string, value: number) => setEdits((before) => ({ ...before, [decision]: { ...before[decision], [key]: value } })),
    isTyping: !seen.includes(decision) && !isStill(),
    typed,
    move: (by: number) => {
      if (step === FIGURES_STEP) typed(); // they are not typed in a second time
      setStep(Math.min(LAST, Math.max(0, step + by)));
    },
  };
}

/** Says each new step aloud. Where the pressed button is gone, the step's name takes the focus and says itself. */
function useStepNews(step: number, sheet: RefObject<HTMLElement>, title: RefObject<HTMLElement>, body: RefObject<HTMLElement>): string {
  const [news, setNews] = useState("");
  const said = useRef(0); // the first step is said on opening (useModal.ts)
  useLayoutEffect(() => {
    if (said.current === step) return;
    said.current = step;
    body.current?.scrollTo(0, 0);
    const at = document.activeElement;
    const isLost = !at || at === sheet.current || !sheet.current?.contains(at);
    if (isLost) title.current?.focus({ preventScroll: true });
    setNews(isLost ? "" : `${stepName(step)}: ${TOUR_STEPS[step].title}`);
  }, [step, sheet, title, body]);
  return news;
}

/** Where the text is taller than the sheet and holds nothing to tab to, the keyboard needs a stop to scroll it. */
function useOverflows(ref: RefObject<HTMLElement>): boolean {
  const [overflows, setOverflows] = useState(false);
  useEffect(() => {
    const box = ref.current;
    if (!box) return;
    const sizes = new ResizeObserver(() => setOverflows(box.scrollHeight > box.clientHeight + 1));
    [box, ...Array.from(box.children)].forEach((el) => sizes.observe(el));
    return () => sizes.disconnect();
  }, [ref]);
  return overflows;
}

export default function TourDialog({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const pressedOutside = useRef(false);
  const { step, decision, choose, edits, change, isTyping, typed, move } = useTour();
  useModal(dialog, title, onClose);
  const news = useStepNews(step, dialog, title, body);
  const overflows = useOverflows(body);
  const close = () => dialog.current?.close();

  const onKeyDown = (event: KeyboardEvent<HTMLDialogElement>) => {
    keepTabInside(event, event.currentTarget);
    if (isField(event.target) || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key === "ArrowRight") move(1);
    if (event.key === "ArrowLeft") move(-1);
  };

  return (
    // The sheet fills the dialog, so a press on the dialog itself is one outside. It has to start there too: a figure marked with the mouse can end there.
    <dialog
      ref={dialog}
      aria-label="Take a tour"
      data-lenis-prevent=""
      className="tour mk-focus-dark"
      onKeyDown={onKeyDown}
      onPointerDown={(event) => (pressedOutside.current = event.target === event.currentTarget)}
      onClick={(event) => pressedOutside.current && event.target === event.currentTarget && close()}
    >
      <div className="tour__sheet">
        <div className="tour__top">
          <p>{stepName(step)}</p>
          <ol aria-hidden="true" className="tour__marks">
            {TOUR_STEPS.map((item, index) => <li key={item.title} data-done={index <= step} />)}
          </ol>
          <button type="button" aria-label="Close the tour" onClick={close} className="tour__close"><Icon name="close" size={22} /></button>
        </div>
        <div ref={body} className="tour__body" {...(overflows ? { tabIndex: 0, role: "group", "aria-labelledby": "tour-title" } : {})}>
          <div>
            <h2 ref={title} id="tour-title" tabIndex={-1}>{TOUR_STEPS[step].title}</h2>
            <p>{TOUR_STEPS[step].text}</p>
            <div key={step} className="ws-root tour__window" data-step={step + 1}>
              {step === 0 && <Choices chosen={decision} onChoose={choose} />}
              {step === FIGURES_STEP && <Figures key={decision} decision={decision} edits={edits} isTyping={isTyping} onTyped={typed} onChange={change} />}
              {step === 2 && <Result decision={decision} edits={edits} />}
              {step === LAST && <Explore decision={decision} edits={edits} onChange={change} />}
            </div>
          </div>
        </div>
        <div className="tour__foot">
          {step < LAST && <button type="button" onClick={close} className="tour__quiet">Skip</button>}
          {step > 0 && <button type="button" onClick={(event) => !isEcho(event) && move(-1)} className="tour__back">Back</button>}
          {step < LAST ? (
            <button key="next" type="button" onClick={(event) => !isEcho(event) && move(1)} className="tour__next">Next</button>
          ) : (
            <DashboardLink key="open" href={decisionHref(decision)} onClick={(event) => isEcho(event) && event.preventDefault()} className={`${buttonProps("gold").className} tour__open`}>
              <span>Open the dashboard</span>
            </DashboardLink>
          )}
        </div>
        <p role="status" className="sr-only">{news}</p>
      </div>
    </dialog>
  );
}
