"use client";

/**
 * components/dashboard/valuations/HomeQuestion.tsx
 *
 * Asked when the address of a valuation becomes another home's while figures
 * are entered in it. Buttons, not a list: what is pressed is done at once.
 */

import { Notice, SecondaryButton } from "../cards";

export const PUT_BACK = "Put the old address back";

interface HomeQuestionProps {
  /** The address the figures were entered for. */
  oldAddress: string;
  /** What is entered, by name. */
  figures: readonly string[];
  onAnswer: (isCleared: boolean) => void;
  /** Undoes what was changed on the page since. */
  onPutBack: () => void;
}

export default function HomeQuestion({ oldAddress, figures, onAnswer, onPutBack }: HomeQuestionProps) {
  return (
    <Notice
      tone="warning" role="alert" title="Is this a different home?"
      actions={(
        <>
          <SecondaryButton size="md" onClick={() => onAnswer(true)}>Different home: remove the old figures</SecondaryButton>
          <SecondaryButton size="md" onClick={() => onAnswer(false)}>Same home: keep them</SecondaryButton>
          <SecondaryButton size="md" onClick={onPutBack}>{PUT_BACK}</SecondaryButton>
        </>
      )}
    >
      Entered for {oldAddress}: {figures.join(", ")}. Nothing on this page is saved until you choose. The commission and next steps stay either way.
    </Notice>
  );
}
