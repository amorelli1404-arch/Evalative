"use client";

/**
 * components/dashboard/guide/QuickGuide.tsx
 *
 * The Quick guide on screen: a small tooltip and a ring on the real control,
 * six times (lib/quickGuide.ts). The page stays in use while it is open, so a
 * figure can be changed and the answer seen to follow. At the end the figures
 * from before are offered back.
 */

import { useRef, type RefObject } from "react";
import { PUT_BACK } from "../../../lib/quickGuide";
import type { WorkspaceViewKey } from "../../../lib/workspaceNav";
import GuideTooltip from "./GuideTooltip";
import { findTarget } from "./guideDom";
import styles from "./quickGuide.module.css";
import { useGuide, type Guide } from "./useGuide";
import { useGuideKeys } from "./useGuideKeys";
import { useGuideLayout } from "./useGuideLayout";

interface QuickGuideProps {
  tier: "pro" | "max";
  /** What the address opens without a ?view= (PremiumDashboard.tsx). */
  openingView?: WorkspaceViewKey;
  /** Counts the starts (useGuideSwitch.ts). */
  run: number;
  buttonRef: RefObject<HTMLButtonElement>;
}

const MAIN_BUTTON = `ws-primary ${styles.button} ${styles.main}`;
const OTHER_BUTTON = `ws-secondary ${styles.button}`;

function StepButtons({ index, isLast, next, back }: { index: number; isLast: boolean } & Pick<Guide, "next" | "back">) {
  return (
    <>
      {index > 0 && <button type="button" className={OTHER_BUTTON} onClick={back}>Back</button>}
      <button type="button" className={MAIN_BUTTON} onClick={next}>{isLast ? "Done" : "Next"}</button>
    </>
  );
}

function AnswerButtons({ answer }: Pick<Guide, "answer">) {
  return (
    <>
      <button type="button" className={MAIN_BUTTON} onClick={() => answer(true)}>{PUT_BACK.putBack}</button>
      <button type="button" className={OTHER_BUTTON} onClick={() => answer(false)}>{PUT_BACK.keep}</button>
    </>
  );
}

/** The keyboard goes to the tooltip, except from somebody who is already typing when the question comes by itself. */
function takeFocus(tip: HTMLElement | null, isUnprompted: boolean): void {
  const active = document.activeElement;
  if (tip === null || (isUnprompted && active !== null && active !== document.body)) return;
  // Already there after Enter: it has to arrive again for the next step to be read out.
  if (active === tip) tip.blur();
  tip.focus({ preventScroll: true });
}

export default function QuickGuide({ tier, openingView, run, buttonRef }: QuickGuideProps) {
  const guide = useGuide({ tier, openingView, run, onClosed: () => buttonRef.current?.focus({ preventScroll: true }) });
  const { phase, steps, next, back, dismiss, answer, said } = guide;
  const tipRef = useRef<HTMLDivElement>(null);
  const originRef = useRef<HTMLDivElement>(null);
  const step = phase.kind === "step" ? steps[phase.index] : null;
  const name = phase.kind === "step" ? `${run}/${phase.index}` : phase.kind === "question" ? "question" : null;

  const { placement, ring, isPinned } = useGuideLayout({
    step: name,
    selector: step?.target ?? null,
    tipRef,
    originRef,
    onSettled: () => takeFocus(tipRef.current, phase.kind === "question" && phase.isUnprompted),
  });
  useGuideKeys({ isOpen: name !== null, tipRef, findControl: () => (step ? findTarget(step.target) : null), onEscape: dismiss });

  return (
    <>
      <div ref={originRef} className={`${styles.origin} no-print`} data-pinned={isPinned || undefined}>
        {ring && <span aria-hidden="true" data-guide-ring="" className={styles.ring} style={ring} />}
      </div>
      <p role="status" className="sr-only no-print">{said}</p>
      {phase.kind === "step" && step && (
        <GuideTooltip ref={tipRef} title={step.title} text={step.text} count={`${phase.index + 1} of ${steps.length}`} placement={placement} onEnter={next} onClose={dismiss}>
          <StepButtons index={phase.index} isLast={phase.index === steps.length - 1} next={next} back={back} />
        </GuideTooltip>
      )}
      {phase.kind === "question" && (
        <GuideTooltip ref={tipRef} title={PUT_BACK.title} text={PUT_BACK.text} placement={placement} onEnter={() => answer(true)}>
          <AnswerButtons answer={answer} />
        </GuideTooltip>
      )}
    </>
  );
}
