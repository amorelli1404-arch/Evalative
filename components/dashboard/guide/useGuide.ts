"use client";

/**
 * components/dashboard/guide/useGuide.ts
 *
 * The course of the Quick guide: which step is shown, and the question about
 * changed figures at its end. The question also comes back when the page went
 * away in the middle, or when a home that was left in the middle is opened
 * again. QuickGuide.tsx draws it.
 */

import { useEffect, useRef, useState } from "react";
import { prefersReducedMotion, scrollBehaviorFor } from "../../../lib/motion";
import { GUIDE_STEPS, PUT_BACK, type GuideStep } from "../../../lib/quickGuide";
import type { WorkspaceViewKey } from "../../../lib/workspaceNav";
import { useOpenProperty } from "../workspace/useOpenProperty";
import { useGuideSnapshot, type GuideFigures } from "./useGuideSnapshot";
import { useGuideTrip } from "./useGuideTrip";

/** A home's figures and its name arrive one after the other, on loading and on switching. */
const HOME_SETTLE_MS = 500;

/** `isUnprompted`: the question came by itself, not because the reader ended the guide just now. */
export type GuidePhase = { kind: "closed" } | { kind: "step"; index: number } | { kind: "question"; isUnprompted: boolean };
const CLOSED: GuidePhase = { kind: "closed" };

export interface Guide {
  phase: GuidePhase;
  steps: readonly GuideStep[];
  next: () => void;
  back: () => void;
  /** Escape or Close: ends the guide, or answers its question with the default. */
  dismiss: () => void;
  answer: (isPutBack: boolean) => void;
  /** Said to a screen reader after the figures were put back. */
  said: string;
}

interface GuideOptions {
  tier: "pro" | "max";
  openingView?: WorkspaceViewKey;
  /** Counts the starts (useGuideSwitch.ts). */
  run: number;
  /** The guide is over: the moment to give the keyboard a place. */
  onClosed: () => void;
}

interface HomeFigures {
  figures: GuideFigures;
  homeId: string | null;
  phase: GuidePhase;
  setPhase: (change: (current: GuidePhase) => GuidePhase) => void;
  /** Opens the view of the step on screen again. */
  resume: () => void;
}

/**
 * Each home has figures of its own. One opened in the middle of the guide, which shows its overview first, has them
 * remembered and the guide goes on with it. One whose figures still carry the guide's changes, from before a reload
 * or a switch, has the earlier ones offered back.
 */
function useHomeFigures({ figures, homeId, phase, setPhase, resume }: HomeFigures): void {
  const latest = useRef({ figures, phase, resume });
  latest.current = { figures, phase, resume };
  useEffect(() => {
    // The question was about the home that has just been left.
    setPhase((current) => (current.kind === "question" ? CLOSED : current));
    if (!figures.isReady) return undefined;
    const timer = window.setTimeout(() => {
      const now = latest.current;
      if (now.phase.kind === "step") {
        now.figures.take();
        now.resume();
      } else if (now.phase.kind === "closed" && !now.figures.settle()) setPhase(() => ({ kind: "question", isUnprompted: true }));
    }, HOME_SETTLE_MS);
    return () => window.clearTimeout(timer);
  }, [homeId, figures.isReady, setPhase]);
}

export function useGuide({ tier, openingView, run, onClosed }: GuideOptions): Guide {
  const { id: homeId } = useOpenProperty();
  const figures = useGuideSnapshot(homeId);
  const steps = GUIDE_STEPS[tier];
  const [phase, setPhase] = useState<GuidePhase>(CLOSED);
  const [said, setSaid] = useState("");
  const index = phase.kind === "step" ? phase.index : 0;

  const close = () => {
    setPhase(CLOSED);
    onClosed();
  };
  const finish = () => {
    if (figures.settle()) close();
    else setPhase({ kind: "question", isUnprompted: false });
  };
  const trip = useGuideTrip(phase.kind === "step", openingView, finish);
  const show = (next: number) => {
    trip.goTo(steps[next].view);
    setPhase({ kind: "step", index: next });
  };
  const start = () => {
    if (phase.kind !== "step") trip.begin();
    setSaid("");
    figures.take();
    show(0);
  };
  const next = () => {
    if (index < steps.length - 1) return show(index + 1);
    // The last view stays open: from its top, it is where the reader's own comparison starts.
    window.scrollTo({ top: 0, behavior: scrollBehaviorFor(prefersReducedMotion()) });
    return finish();
  };
  const answer = (isPutBack: boolean) => {
    if (isPutBack) figures.putBack();
    else figures.keepChanges();
    setSaid(isPutBack ? PUT_BACK.done : "");
    close();
  };
  const dismiss = () => {
    if (phase.kind === "question") return answer(true);
    trip.goHome();
    return finish();
  };

  useHomeFigures({ figures, homeId, phase, setPhase, resume: () => trip.goTo(steps[index].view) });
  const startNow = useRef(start);
  startNow.current = start;
  useEffect(() => { if (run > 0) startNow.current(); }, [run]);

  return { phase, steps, next, back: () => show(Math.max(0, index - 1)), dismiss, answer, said };
}
