"use client";

/**
 * components/dashboard/personal/agency/OwnWorkPart.tsx
 *
 * Which of the older properties and tasks in this browser are the reader's,
 * for somebody without an agency. Asked once. Nothing is deleted, and an
 * answer can be looked at again.
 */

import { useState } from "react";
import { useOwnQuestion } from "../../agency/useOwnQuestion";
import { SecondaryButton } from "../../cards";
import { COLORS, TYPE } from "../../theme";
import { PrimaryButton, TextAction } from "../../ui";
import Part from "../Part";
import ChooseOwn from "./ChooseOwn";

const BODY = { ...TYPE.body, color: COLORS.inkMuted } as const;
const NONE: ReadonlySet<string> = new Set();
const REFUSED = "This browser refused to keep your answer, so nothing was changed. Its storage may be full or blocked.";

export default function OwnWorkPart({ saved, onStatus }: { saved: string | null; onStatus: (text: string) => void }) {
  const { asked, declined, answer, lookAgain } = useOwnQuestion();
  const [chosenIds, setChosenIds] = useState<ReadonlySet<string>>(NONE);
  const [problem, setProblem] = useState<string | null>(null);
  if (asked.length + declined.length === 0) return null;

  const choose = (id: string, isChosen: boolean) => setChosenIds((now) => new Set(isChosen ? [...Array.from(now), id] : Array.from(now).filter((one) => one !== id)));
  const take = (mine: ReadonlySet<string>) => {
    const isKept = answer(mine);
    setProblem(isKept ? null : REFUSED);
    if (!isKept) return;
    setChosenIds(NONE);
    onStatus(mine.size === 0 ? "Your answer is saved." : "They are in your workspace.");
  };

  return (
    <Part title="Your earlier work" saved={saved}>
      {asked.length > 0 ? (
        <>
          <ChooseOwn items={asked} chosenIds={chosenIds} onChoose={choose} />
          <p style={BODY}>The ones you leave out stay in this browser for the person they belong to. You are not shown them again.</p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <PrimaryButton disabled={chosenIds.size === 0} onClick={() => take(chosenIds)}>These are mine</PrimaryButton>
            <TextAction className="min-h-[44px]" onClick={() => take(NONE)}>None are mine</TextAction>
          </div>
        </>
      ) : (
        <>
          <p style={BODY}>You said that {declined.length === 1 ? "1 property or task" : `${declined.length.toLocaleString("en-US")} properties and tasks`} in this browser {declined.length === 1 ? "is" : "are"} not yours.</p>
          <div><SecondaryButton size="md" onClick={() => setProblem(lookAgain() ? null : REFUSED)}>Look again</SecondaryButton></div>
        </>
      )}
      {problem && <p role="alert" style={{ ...TYPE.body, color: COLORS.clay }}>{problem}</p>}
    </Part>
  );
}
