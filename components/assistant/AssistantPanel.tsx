"use client";

/**
 * components/assistant/AssistantPanel.tsx
 *
 * The assistant's window: a card in the corner, on a phone a sheet at the foot
 * of the screen. The page behind it stays in use. A question is typed or
 * picked; the answer says where to go on, and names what people ask next.
 * Every question can also be looked up in one list, by subject.
 */

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { COMPANY_EMAIL } from "../../lib/inquiry";
import { forAgents, isForAgents } from "./agencyWording";
import { answerTo, keepTurns, LONGEST, readTurns, turnOf, type Turn } from "./conversation";
import { isDashboard } from "./openAssistant";
import TopicLinks from "./TopicLinks";
import { GROUP_LABELS, GROUPS_IN_ORDER, startersFor, TOPICS, topicOf, type Topic, type TopicLink } from "./topics";
import { useSheet } from "./useSheet";

export interface AssistantPanelProps {
  pathname: string;
  onClose: (returnsFocus: boolean) => void;
  onWalk: () => void;
}

const WALK: readonly TopicLink[] = [{ label: "Show me around", act: "walk" }];

/** How a line is worded on the open page. */
type Say = (text: string) => string;
const asWritten: Say = (text) => text;

function Questions({ topics, say, onPick }: { topics: readonly Topic[]; say: Say; onPick: (topic: Topic) => void }) {
  return (
    <ul className="ask-questions">
      {topics.map((topic) => (
        <li key={topic.id}>
          <button type="button" onClick={() => onPick(topic)}>
            {say(topic.question)}
          </button>
        </li>
      ))}
    </ul>
  );
}

/** What is said when no ready answer fits. */
function NoAnswer({ turn, say, onPick, onList }: { turn: Turn; say: Say; onPick: (topic: Topic) => void; onList: () => void }) {
  return (
    <>
      <p>
        {turn.isForeign
          ? "I can only answer in English. Try your question in English, or pick one from the list."
          : turn.near.length > 0
            ? "I'm not sure what you mean. Is it one of these?"
            : "I don't have an answer to that. Try it in other words, or pick a question from the list."}
      </p>
      {turn.near.length > 0 && <Questions topics={turn.near} say={say} onPick={onPick} />}
      <ul className="ask-links">
        <li>
          <button type="button" onClick={onList}>
            See all questions
          </button>
        </li>
        <li>
          <a href={`mailto:${COMPANY_EMAIL}`}>Write to us</a>
        </li>
      </ul>
    </>
  );
}

export default function AssistantPanel({ pathname, onClose, onWalk }: AssistantPanelProps) {
  const id = useId();
  const [turns, setTurns] = useState<Turn[]>(readTurns);
  const [isListing, setIsListing] = useState(false);
  const [typed, setTyped] = useState("");
  const panel = useRef<HTMLDivElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const isPhone = useSheet(panel);
  const isInDashboard = isDashboard(pathname);
  const say = isInDashboard ? forAgents : asWritten;

  // A finger gets the window first: the keyboard on the screen would cover half of it.
  useEffect(() => {
    const hasMouse = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    (hasMouse ? field.current : panel.current)?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented && panel.current?.contains(document.activeElement)) onClose(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // The newest question stands at the top, with its answer below it.
  useLayoutEffect(() => {
    const box = log.current;
    if (!box) return;
    const newest = isListing ? null : box.querySelector<HTMLElement>(".ask-turn:last-of-type");
    box.scrollTop = newest ? newest.offsetTop - box.offsetTop : 0;
  }, [turns, isListing]);

  const add = useCallback((turn: Turn) => {
    setIsListing(false);
    setTurns((before) => {
      const after = [...before, turn];
      keepTurns(after);
      return after;
    });
  }, []);
  const pick = useCallback((topic: Topic) => {
    add(turnOf(topic));
    // The row that had the keyboard is gone or far up: the reading goes on at the window.
    panel.current?.focus({ preventScroll: true });
  }, [add]);

  const send = (event: FormEvent) => {
    event.preventDefault();
    if (typed.trim() === "") return field.current?.focus();
    add(answerTo(typed));
    setTyped("");
  };
  const startOver = () => {
    keepTurns([]);
    setTurns([]);
    setIsListing(false);
    panel.current?.focus({ preventScroll: true });
  };
  const leave = (isOnThisPage: boolean) => {
    // On a phone the window covers what the link leads to.
    if (isPhone || !isOnThisPage) onClose(false);
  };

  return (
    <div ref={panel} className="ask-panel" role="dialog" aria-labelledby={`${id}-title`} aria-describedby={`${id}-note`} tabIndex={-1} data-lenis-prevent="">
      <div className="ask-panel__head">
        <div>
          <h2 id={`${id}-title`}>Ask a question</h2>
          <p id={`${id}-note`}>Ready answers from our own pages. No AI.</p>
        </div>
        <button type="button" className="ask-close" aria-label="Close" onClick={() => onClose(true)}>
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
            <path d="M5.5 5.5l13 13M18.5 5.5l-13 13" />
          </svg>
        </button>
      </div>

      <div ref={log} className="ask-log" tabIndex={-1}>
        {isListing ? (
          <div className="ask-all">
            {GROUPS_IN_ORDER.map((group) => (
              <details key={group}>
                <summary>{GROUP_LABELS[group]}</summary>
                <Questions topics={TOPICS.filter((topic) => topic.group === group && (!isInDashboard || isForAgents(topic.id)))} say={say} onPick={pick} />
              </details>
            ))}
          </div>
        ) : (
          <>
            {turns.length === 0 && (
              <div className="ask-start">
                {/* The walk is through the homepage: from a dashboard it would lead away from the work. */}
                {!isInDashboard && <TopicLinks links={WALK} pathname={pathname} onWalk={onWalk} onLeave={leave} />}
                <p className="ask-label">Common questions</p>
                <Questions topics={startersFor(pathname)} say={say} onPick={pick} />
              </div>
            )}
            <div role="log" aria-label="Answers">
              {turns.map((turn, index) => (
                <article key={index} className="ask-turn">
                  <h3>{turn.asked === turn.topic?.question ? say(turn.asked) : turn.asked}</h3>
                  {/* Asked in other words: which question this answers. */}
                  {turn.topic?.group && turn.topic.question !== turn.asked && <p className="ask-label">{say(turn.topic.question)}</p>}
                  {turn.topic ? (
                    <>
                      {turn.topic.answer.map((text) => (
                        <p key={text}>{say(text)}</p>
                      ))}
                      {turn.topic.list && (
                        <dl>
                          {turn.topic.list.map(({ term, text }) => (
                            <div key={term}>
                              <dt>{say(term)}</dt>
                              <dd>{say(text)}</dd>
                            </div>
                          ))}
                        </dl>
                      )}
                      {turn.topic.links && <TopicLinks links={turn.topic.links} pathname={pathname} onWalk={onWalk} onLeave={leave} />}
                    </>
                  ) : (
                    <NoAnswer turn={turn} say={say} onPick={pick} onList={() => setIsListing(true)} />
                  )}
                </article>
              ))}
            </div>
            <Next turn={turns[turns.length - 1]} say={say} onPick={pick} />
          </>
        )}
      </div>

      <div className="ask-panel__foot">
        <form onSubmit={send} className="ask-form">
          <label htmlFor={`${id}-field`} className="sr-only">
            Your question
          </label>
          <input
            ref={field}
            id={`${id}-field`}
            type="text"
            value={typed}
            maxLength={LONGEST}
            placeholder="Type your question"
            autoComplete="off"
            enterKeyHint="send"
            onChange={(event) => setTyped(event.target.value)}
          />
          <button type="submit" className="ask-main">
            Ask
          </button>
        </form>
        <div className="ask-panel__ways">
          <button type="button" className="ask-text" onClick={() => setIsListing((now) => !now)}>
            {isListing ? "Back" : "All questions"}
          </button>
          {turns.length > 0 && !isListing && (
            <button type="button" className="ask-text" onClick={startOver}>
              Start over
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/** What people tend to ask after the last answer. */
function Next({ turn, say, onPick }: { turn: Turn | undefined; say: Say; onPick: (topic: Topic) => void }) {
  const next = (turn?.topic?.next ?? []).flatMap((id) => topicOf(id) ?? []);
  if (next.length === 0) return null;
  return (
    <div className="ask-next">
      <p className="ask-label">People also ask</p>
      <Questions topics={next} say={say} onPick={onPick} />
    </div>
  );
}
