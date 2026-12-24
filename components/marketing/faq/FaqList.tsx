"use client";

/**
 * components/marketing/faq/FaqList.tsx
 *
 * Every question of /faq in its group (questions.ts), with a search. What is
 * typed stays in the page.
 */

import { useState } from "react";
import OpenLinked from "./OpenLinked";
import Question from "./Question";
import { GROUPS, mentions, wordsOf } from "./questions";

export default function FaqList() {
  const [query, setQuery] = useState("");
  const words = wordsOf(query);
  const groups = GROUPS.map((group) => ({ ...group, questions: group.questions.filter((question) => mentions(question, words)) })).filter(
    ({ questions }) => questions.length > 0,
  );
  const count = groups.reduce((sum, { questions }) => sum + questions.length, 0);

  return (
    <div className="faq">
      <OpenLinked />
      <div className="faq__side">
        <div role="search" className="faq__search">
          <label htmlFor="faq-search">Search the questions</label>
          <input id="faq-search" type="search" value={query} autoComplete="off" onChange={(event) => setQuery(event.target.value)} />
          <p role="status">{words.length === 0 ? "" : count === 0 ? "No question has these words. Try another one." : `${count} ${count === 1 ? "question" : "questions"} found`}</p>
        </div>
        <nav aria-label="Question groups">
          <ul>
            {groups.map(({ id, label }) => (
              <li key={id}>
                <a href={`#${id}`}>{label}</a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <div className="faq__groups">
        {groups.map(({ id, label, questions }) => (
          <section key={id} id={id} aria-labelledby={`${id}-title`}>
            <h2 id={`${id}-title`}>{label}</h2>
            {questions.map((item) => (
              <Question key={item.id} id={item.id} question={item.question}>
                <p>{item.answer}</p>
              </Question>
            ))}
          </section>
        ))}
      </div>
    </div>
  );
}
