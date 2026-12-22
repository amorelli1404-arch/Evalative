"use client";

/**
 * components/dashboard/advisor/QuestionField.tsx
 *
 * The question field: a combobox whose list holds the questions the
 * advisor can answer. Focus stays in the field while the arrow keys move
 * through the list. Enter asks the picked question, or what was typed.
 */

import { useId, useState, type FormEvent, type KeyboardEvent } from "react";
import { suggestQuestions } from "../../../lib/advisor/matcher";
import type { AdvisorQuestion } from "../../../lib/advisor/types";
import { COLORS, SHADOW, TYPE } from "../theme";
import { INPUT_STYLE, PrimaryButton } from "../ui";

const MAX_QUESTION_LENGTH = 160;

interface QuestionFieldProps {
  titleOf: (question: AdvisorQuestion) => string;
  onAsk: (question: AdvisorQuestion) => void;
  /** Enter or Ask with nothing picked from the list. */
  onSubmitText: (text: string) => void;
}

export default function QuestionField({ titleOf, onAsk, onSubmitText }: QuestionFieldProps) {
  const id = useId();
  const listId = `${id}-list`;
  const optionId = (index: number) => `${id}-option-${index}`;
  const [text, setText] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const suggestions = suggestQuestions(text, titleOf, new Date().getFullYear());
  const isShown = isOpen && suggestions.length > 0;
  const current = isShown && active < suggestions.length ? active : -1;

  const close = () => {
    setIsOpen(false);
    setActive(-1);
  };
  const choose = (question: AdvisorQuestion) => {
    setText(titleOf(question));
    close();
    onAsk(question);
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (current >= 0) return choose(suggestions[current]);
    close();
    if (text.trim() !== "") onSubmitText(text);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Escape" && isShown) {
      event.preventDefault();
      close();
      return;
    }
    const step = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
    if (step === 0 || suggestions.length === 0) return;
    event.preventDefault();
    setIsOpen(true);
    // One stop past either end is the typed text itself.
    const stops = suggestions.length + 1;
    setActive(((current + 1 + step + stops) % stops) - 1);
  };

  return (
    <form onSubmit={submit} role="search" aria-label="Ask about this home" className="min-w-0">
      <label htmlFor={`${id}-input`} className="block mb-1.5" style={{ ...TYPE.fieldLabel, color: COLORS.inkMuted }}>Your question</label>
      <div className="flex flex-col sm:flex-row sm:items-start gap-3">
        <div className="relative flex-1 min-w-0">
          <input
            id={`${id}-input`}
            type="text"
            role="combobox"
            autoComplete="off"
            aria-autocomplete="list"
            aria-expanded={isShown}
            aria-controls={listId}
            aria-activedescendant={current >= 0 ? optionId(current) : undefined}
            aria-describedby={`${id}-help`}
            maxLength={MAX_QUESTION_LENGTH}
            placeholder="What happens if I sell in 5 years?"
            value={text}
            onChange={(event) => { setText(event.target.value); setIsOpen(true); setActive(-1); }}
            onKeyDown={onKeyDown}
            onBlur={close}
            className="ws-input w-full px-3 h-11 border"
            style={{ ...INPUT_STYLE, ...TYPE.body, fontSize: "16px" }}
          />
          <ul
            id={listId}
            role="listbox"
            aria-label="Questions it can answer"
            hidden={!isShown}
            className="absolute left-0 right-0 top-full mt-1 z-20 p-1"
            style={{ backgroundColor: COLORS.raised, border: `1px solid ${COLORS.lineStrong}`, borderRadius: "var(--ws-radius)", boxShadow: SHADOW.popover }}
          >
            {suggestions.map((question, index) => (
              <li
                key={question.id}
                id={optionId(index)}
                role="option"
                aria-selected={index === current}
                // Keeps focus in the field, so its blur does not close the list before the click lands.
                onPointerDown={(event) => event.preventDefault()}
                onClick={() => choose(question)}
                className="ws-row px-3 py-2.5 cursor-pointer"
                style={{ ...TYPE.body, lineHeight: 1.35, color: COLORS.ink, backgroundColor: index === current ? COLORS.hover : undefined }}
              >
                {titleOf(question)}
              </li>
            ))}
          </ul>
        </div>
        <PrimaryButton type="submit" disabled={text.trim() === ""}>Ask</PrimaryButton>
      </div>
      <p id={`${id}-help`} className="mt-2" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>Answers are calculated from your figures, with set formulas and set wording.</p>
    </form>
  );
}
