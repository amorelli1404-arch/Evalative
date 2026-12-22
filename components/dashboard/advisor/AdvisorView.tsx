"use client";

/**
 * components/dashboard/advisor/AdvisorView.tsx
 *
 * The property advisor: pick a home, ask one of the questions it knows,
 * and read a structured answer worked out by the workspace's calculators
 * (lib/advisor). There is no language model behind it, and the field
 * says so. The question is kept while figures or the home change; the answer
 * is worked out again.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { buildAnswer } from "../../../lib/advisor/buildAnswer";
import { matchQuestion } from "../../../lib/advisor/matcher";
import { paramControl } from "../../../lib/advisor/params";
import { QUESTION_GROUPS, questionTitle } from "../../../lib/advisor/questions";
import type { AdvisorContext, AdvisorQuestion, QuestionId } from "../../../lib/advisor/types";
import { Card, Notice } from "../cards";
import type { PanelProps } from "../PremiumDashboard";
import { COLORS, SPACE, TYPE } from "../theme";
import { Eyebrow, SectionHeader, TextAction } from "../ui";
import { useDebouncedValue } from "../useDebouncedValue";
import AnswerPanel from "./AnswerPanel";
import HomePicker from "./HomePicker";
import QuestionField from "./QuestionField";
import { useAdvisorContext } from "./useAdvisorContext";

type TitleOf = (question: AdvisorQuestion) => string;
type Ask = (question: AdvisorQuestion) => void;

function Unmatched({ text, closest, titleOf, onAsk }: { text: string; closest: QuestionId[]; titleOf: TitleOf; onAsk: Ask }) {
  return (
    <Notice tone="warning" title={<span className="min-w-0 break-words">I can&apos;t answer &ldquo;{text}&rdquo;. These are the closest questions I can answer.</span>}>
      <ul className="mt-2 flex flex-col items-start gap-2.5">
        {closest.map((id) => <li key={id}><TextAction className="text-left" onClick={() => onAsk({ id, params: {} })}>{titleOf({ id, params: {} })}</TextAction></li>)}
      </ul>
    </Notice>
  );
}

function QuestionChoices({ current, titleOf, onAsk }: { current: QuestionId | null; titleOf: TitleOf; onAsk: Ask }) {
  return (
    <Card titleId="advisor-questions" title={current === null ? "Questions it can answer" : "Ask something else"}>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-6">
        {QUESTION_GROUPS.map((group) => (
          <div key={group.title}>
            <Eyebrow>{group.title}</Eyebrow>
            <ul aria-label={group.title} style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
              {group.ids.map((id) => (
                <li key={id} style={{ borderBottom: `1px solid ${COLORS.hairline}` }}>
                  <button type="button" aria-current={id === current ? "true" : undefined} onClick={() => onAsk({ id, params: {} })} className="ws-row w-full text-left px-2 py-3" style={{ ...TYPE.body, lineHeight: 1.4, color: id === current ? COLORS.accent : COLORS.ink }}>
                    {titleOf({ id, params: {} })}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </Card>
  );
}

function useQuestion(ctx: AdvisorContext) {
  const [asked, setAsked] = useState<{ question: AdvisorQuestion; count: number } | null>(null);
  const [unmatched, setUnmatched] = useState<{ text: string; closest: QuestionId[] } | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const count = asked?.count ?? 0;

  // Asking moves to the answer: the control used may be gone, and on a phone the answer is off screen.
  useEffect(() => {
    if (count > 0) headingRef.current?.focus();
  }, [count]);

  const ask = useCallback((question: AdvisorQuestion) => {
    setUnmatched(null);
    setAsked((current) => ({ question, count: (current?.count ?? 0) + 1 }));
  }, []);
  const askText = useCallback((text: string) => {
    const result = matchQuestion(text, new Date().getFullYear());
    if (result.status === "matched") ask(result.question);
    else {
      // An answer to something else must not look like the answer to this.
      setAsked(null);
      setUnmatched({ text: text.trim(), closest: result.closest });
    }
  }, [ask]);
  /** The number changed in place, so focus stays in its field. */
  const changeParams = useCallback((params: AdvisorQuestion["params"]) => setAsked((current) => (current ? { ...current, question: { ...current.question, params } } : null)), []);

  const question = asked?.question ?? null;
  const answer = useMemo(() => (question ? buildAnswer(question, ctx) : null), [question, ctx]);
  return { question, answer, unmatched, ask, askText, changeParams, headingRef };
}

export default function AdvisorView({ tier, onNavigate }: PanelProps) {
  const ctx = useAdvisorContext(tier);
  const { question, answer, unmatched, ask, askText, changeParams, headingRef } = useQuestion(ctx);
  const { assumptions, limits } = ctx;
  const titleOf = useCallback((entry: AdvisorQuestion) => questionTitle(entry, { assumptions, limits }), [assumptions, limits]);
  const control = question ? paramControl(question.id, question.params, ctx) : null;
  const result = unmatched ? `I can't answer that. ${unmatched.closest.length} closest questions are listed.` : answer?.headline ?? "";
  // Said once the figures settle, not on every keystroke in a number field.
  const announcement = useDebouncedValue(result);

  return (
    <div className={SPACE.block}>
      <div>
        <SectionHeader level="view" eyebrow="Property advisor" title="Ask about your home" description="Pick a home and a question. Each answer shows its figures, its assumptions and what is missing." className="mb-6" />
        <Card>
          <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-x-6 gap-y-4">
            <HomePicker onAddHome={() => onNavigate("properties")} />
            <QuestionField titleOf={titleOf} onAsk={ask} onSubmitText={askText} />
          </div>
        </Card>
        <p role="status" className="sr-only">{announcement}</p>
      </div>
      {unmatched && <Unmatched {...unmatched} titleOf={titleOf} onAsk={ask} />}
      {answer && <AnswerPanel ref={headingRef} answer={answer} control={control} onParams={changeParams} titleOf={titleOf} onAsk={ask} onNavigate={onNavigate} />}
      <QuestionChoices current={question?.id ?? null} titleOf={titleOf} onAsk={ask} />
    </div>
  );
}
