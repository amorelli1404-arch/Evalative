"use client";

// components/marketing/page/faq/FaqList.tsx
//
// The questions of /faq in their groups (questions.ts), each a list between
// hairlines as on the homepage (closing/Question.tsx, faq.css .qa). From
// 1024px the names of the groups and the search stand beside them and stay in
// view; a gold line marks the group one is reading.
//
// The address of a question (#how-accurate-is-it) is the id of its answer,
// inside the <details>, so browsers open the question for it by themselves;
// the script does it for those that do not.

import { useEffect, useMemo, useRef, useState, type FormEvent, type MouseEvent } from "react";
import { useSeen } from "../../cards/useSeen";
import Question from "../../closing/Question";
import { useFolds } from "../../closing/useFolds";
import { flyTo } from "../../light/scroll";
import { GROUPS, mentions, plain, QUESTION_COUNT, wordsOf, type Group } from "./questions";
import "../../faq.css";
import "../faq-page.css";

function QuestionGroup({ group, words }: { group: Group; words: string[] }) {
  const ref = useRef<HTMLDivElement>(null);
  useSeen(ref, 0.2);
  const shown = group.questions.map((q) => mentions(q, words));
  return (
    <section id={group.id} aria-labelledby={`${group.id}-title`} hidden={!shown.some(Boolean)} className="faq-group">
      <h2 id={`${group.id}-title`} tabIndex={-1} className="title title--sm">
        {group.label}
      </h2>
      <div ref={ref} className="qa">
        <ul>
          {group.questions.map((q, i) => (
            <Question key={q.id} question={q.question} answerId={q.id} hidden={!shown[i]}>
              <p data-find="">{q.answer}</p>
            </Question>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** Marks the words found, in the browsers that can do it without touching the text. */
function useMarkedWords(root: { current: HTMLElement | null }, words: string[]) {
  useEffect(() => {
    if (!root.current || !words.length || !("highlights" in CSS) || typeof Highlight === "undefined") return;
    const marked = new Highlight();
    root.current.querySelectorAll("[data-find]").forEach((el) => {
      const node = el.firstChild;
      const text = plain(node?.nodeValue ?? "");
      if (!node || text.length !== node.nodeValue?.length) return;
      words.forEach((word) => {
        for (let at = text.indexOf(word); at >= 0; at = text.indexOf(word, at + word.length)) {
          const range = new Range();
          range.setStart(node, at);
          range.setEnd(node, at + word.length);
          marked.add(range);
        }
      });
    });
    CSS.highlights.set("faq-found", marked);
    return () => void CSS.highlights.delete("faq-found");
  }, [root, words]);
}

/** Where a group stops under the header. */
const HEAD = 112;
/** A pause in typing. Not before: every key would end the scroll that the one before it began (light/scroll.ts). */
const PAUSE = 300; // ms

const itemOf = (id: string) => (id ? document.getElementById(id)?.closest<HTMLDetailsElement>("details.qa__item") ?? null : null);
const hashId = () => {
  const raw = window.location.hash.slice(1);
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw; // a damaged link, such as /faq#100%
  }
};

export default function FaqList() {
  const listRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const pause = useRef(0);
  const [query, setQuery] = useState("");
  const [here, setHere] = useState(GROUPS[0].id);
  const words = useMemo(() => wordsOf(query), [query]);
  const foundIn = (g: Group) => g.questions.filter((q) => mentions(q, words)).length;
  const found = GROUPS.reduce((n, g) => n + foundIn(g), 0);
  // The mark never stands at a group without a hit: the first one with one takes it.
  const holding = GROUPS.filter(foundIn).map((g) => g.id);
  const marked = holding.indexOf(here) < 0 ? holding[0] : here;
  // The count says what is really looked for: every word, not the phrase.
  const asked = words.length > 2 ? "all these words" : query.trim().split(/\s+/).map((w) => `\u201c${w}\u201d`).join(" and ");
  useMarkedWords(listRef, words);
  useFolds(listRef);

  useEffect(() => () => window.clearTimeout(pause.current), []);

  // A link to a question opens it.
  useEffect(() => {
    const open = () => {
      const item = itemOf(hashId());
      if (!item) return;
      setQuery("");
      const late = !item.open;
      item.open = true;
      if (late) requestAnimationFrame(() => document.getElementById(hashId())?.scrollIntoView({ block: "start" }));
    };
    open();
    // Typed before the page was ready.
    if (inputRef.current?.value) setQuery(inputRef.current.value);
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);

  // Which group is being read; and the address bar names the question last opened, so it can be copied.
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const watch = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setHere(e.target.id)),
      { rootMargin: "-32% 0px -60%" },
    );
    list.querySelectorAll(".faq-group").forEach((el) => watch.observe(el));
    const onToggle = (e: Event) => {
      // One that begins to close says so once too early: it is measured shut, and open again until the answer is covered.
      if (!(e.target instanceof HTMLDetailsElement) || e.target.hasAttribute("data-closing")) return;
      const id = e.target.querySelector(".qa__answer")?.id;
      const url = e.target.open ? `#${id}` : hashId() === id ? window.location.pathname + window.location.search : null;
      if (url && url !== window.location.hash) window.history.replaceState(window.history.state, "", url);
    };
    // toggle does not bubble.
    list.addEventListener("toggle", onToggle, true);
    return () => {
      watch.disconnect();
      list.removeEventListener("toggle", onToggle, true);
    };
  }, []);

  const go = (event: MouseEvent<HTMLAnchorElement>, id: string) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    window.clearTimeout(pause.current);
    setQuery("");
    setHere(id);
    // After the whole group is back on the page.
    requestAnimationFrame(() => {
      const group = document.getElementById(id);
      if (!group) return;
      window.history.pushState(window.history.state, "", `#${id}`);
      void flyTo(group, -HEAD).then(() => document.getElementById(`${id}-title`)?.focus({ preventScroll: true }));
    });
  };

  /** Brings what is found next to the search (wide) or right under it. */
  const showFound = (goal: HTMLElement | null) => {
    if (goal && goal.getBoundingClientRect().top > window.innerHeight * 0.4) void flyTo(goal, -HEAD);
  };

  const type = (value: string) => {
    const list = listRef.current;
    window.clearTimeout(pause.current);
    if (list && wordsOf(value).length) {
      const wide = window.matchMedia("(min-width: 1024px)").matches;
      const top = list.getBoundingClientRect().top;
      if (wide && top < HEAD) {
        // Read further down: the list is about to get short, and its foot would pull the search off the screen.
        window.scrollTo({ top: window.scrollY + top - HEAD, behavior: "instant" });
      } else {
        pause.current = window.setTimeout(() => showFound(wide ? list : formRef.current), PAUSE);
      }
    }
    setQuery(value);
  };

  const toFirst = (event: FormEvent) => {
    event.preventDefault();
    window.clearTimeout(pause.current);
    const first = listRef.current?.querySelector<HTMLElement>(".faq-group:not([hidden]) li:not([hidden]) summary");
    if (!first || !words.length) return;
    first.focus({ preventScroll: true });
    void flyTo(first, -200);
  };

  const clear = () => {
    window.clearTimeout(pause.current);
    setQuery("");
    inputRef.current?.focus();
  };

  return (
    <div className="wrap faq">
      <div className="faq__side">
        <form ref={formRef} role="search" className="faq-find" onSubmit={toFirst}>
          <label htmlFor="faq-find">Find a word</label>
          <div className="faq-find__line">
            <input
              ref={inputRef}
              id="faq-find"
              type="search"
              value={query}
              onChange={(e) => type(e.target.value)}
              autoComplete="off"
              placeholder="such as MLS"
              spellCheck={false}
              enterKeyHint="search"
              aria-describedby="faq-find-count"
            />
            <button type="button" onClick={clear} hidden={!query}>
              Clear
            </button>
          </div>
          <p id="faq-find-count" role="status">
            {words.length === 0
              ? `${QUESTION_COUNT} questions in ${GROUPS.length} groups`
              : found === 0
                ? `None of the ${QUESTION_COUNT} questions mentions ${asked}.`
                : `${found} of ${QUESTION_COUNT} questions ${found === 1 ? "mentions" : "mention"} ${asked}.`}
          </p>
        </form>
        {/* The search only works with the script. */}
        <noscript>
          <style>{".faq-find{display:none!important}"}</style>
        </noscript>
        <nav aria-label="Groups of questions" className="faq-groups">
          <ul>
            {GROUPS.map((g) => (
              <li key={g.id}>
                <a href={`#${g.id}`} aria-current={marked === g.id ? "true" : undefined} data-none={foundIn(g) ? undefined : ""} onClick={(e) => go(e, g.id)}>
                  {g.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <div ref={listRef} data-searching={words.length ? "" : undefined} className="faq__list">
        {GROUPS.map((g) => (
          <QuestionGroup key={g.id} group={g} words={words} />
        ))}
        {found === 0 ? (
          <div className="faq-none">
            <p>No question or answer has these words. A shorter word may find one.</p>
            <button type="button" className="text-link" onClick={clear}>
              Show all {QUESTION_COUNT} questions
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
