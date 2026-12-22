"use client";

// components/marketing/page/faq/FaqCatalogue.tsx
//
// The cabinet of a card catalogue. Beside the text stands the cabinet, seen
// from a little above: four labelled drawers that lead to the four drawers of
// cards, and a slip of paper to find a word. The drawer one is reading is
// pulled out, and behind each front stand as many cards as it holds.
//
// The drawers of cards are the homepage's (dawn.css, HomeFaq.tsx). A card is
// a native <details>: it works without JavaScript, with every screen reader
// and with find in page. The address of a question (#how-accurate-is-it) is
// the id of its answer, inside the card, so browsers open the card for it by
// themselves; the script does it for those that do not.

import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent, type MouseEvent, type ReactNode } from "react";
import { useSeen } from "../../cards/useSeen";
import { flyTo } from "../../light/scroll";
import { DRAWERS, mentions, plain, QUESTION_COUNT, wordsOf, type Drawer, type Question } from "./questions";
import { slideAlong } from "./slide";
import "../../dawn.css";
import "../faq-page.css";

const pieces = (n: number) => `${n} ${n === 1 ? "question" : "questions"}`;

/** One card. `place` counts from the back of the drawer; the tabs stand in three staggered places. */
function Card({ q, place, shown }: { q: Question; place: number; shown: boolean }) {
  return (
    <div className="drawer__slot" hidden={!shown} style={{ "--i": place } as CSSProperties}>
      <details className="paper drawer__card mk-faq" data-lit="">
        <summary>
          <span aria-hidden="true" className="drawer__tab" style={{ "--at": [2, 1, 0][place % 3] } as CSSProperties}>
            {q.tab}
          </span>
          <span className="drawer__line">
            <span className="drawer__question" data-find="">
              {q.question}
            </span>
            <svg aria-hidden="true" viewBox="0 0 20 20" className="drawer__mark" fill="none" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="m4 7.5 6 6 6-6" />
            </svg>
          </span>
        </summary>
        <div id={q.id} className="drawer__answer">
          <hr className="groove" />
          <p data-find="">{q.answer}</p>
        </div>
      </details>
    </div>
  );
}

function OpenDrawer({ drawer, words }: { drawer: Drawer; words: string[] }) {
  const ref = useRef<HTMLDivElement>(null);
  useSeen(ref, 0.25);
  const shown = drawer.questions.map((q) => mentions(q, words));
  const count = shown.filter(Boolean).length;
  return (
    <section id={drawer.id} aria-labelledby={`${drawer.id}-title`} hidden={count === 0} className="faq-drawer">
      <div ref={ref} className="drawer" style={{ "--n": count + 1 } as CSSProperties}>
        <div aria-hidden="true" className="drawer__box" />
        <div className="drawer__cards">
          <div className="drawer__slot" style={{ "--i": 0 } as CSSProperties}>
            <div className="faq-guide">
              <h2 id={`${drawer.id}-title`} tabIndex={-1}>
                {drawer.label}
              </h2>
            </div>
          </div>
          {drawer.questions.map((q, i) => (
            <Card key={q.id} q={q} shown={shown[i]} place={shown.slice(0, i + 1).filter(Boolean).length} />
          ))}
        </div>
        <div aria-hidden="true" className="drawer__front">
          <span className="drawer__pull" />
        </div>
      </div>
    </section>
  );
}

/** The cabinet's own small drawers, a way to each drawer of cards. */
function Cabinet({ here, words, onGo }: { here: string | undefined; words: string[]; onGo: (event: MouseEvent<HTMLAnchorElement>, id: string) => void }) {
  return (
    <nav aria-label="Drawers" className="cabinet">
      <ul>
        {DRAWERS.map((d) => {
          const count = d.questions.filter((q) => mentions(q, words)).length;
          return (
            <li key={d.id}>
              <a href={`#${d.id}`} aria-current={here === d.id ? "true" : undefined} onClick={(e) => onGo(e, d.id)}>
                <span aria-hidden="true" className="cabinet__tray" />
                {d.questions.map((q, i) => (
                  <span key={q.id} aria-hidden="true" className="cabinet__card" data-out={mentions(q, words) ? undefined : ""} style={{ "--k": i } as CSSProperties} />
                ))}
                <span className="cabinet__front">
                  <span className="cabinet__label">
                    <b>{d.label}</b>
                    <span>{words.length > 0 ? `${count} of ${d.questions.length}` : pieces(count)}</span>
                  </span>
                  <span aria-hidden="true" className="cabinet__pull" />
                </span>
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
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

const cardOf = (id: string) => (id ? document.getElementById(id)?.closest<HTMLDetailsElement>("details.drawer__card") ?? null : null);
const hashId = () => {
  const raw = window.location.hash.slice(1);
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw; // a damaged link, such as /faq#100%
  }
};

export default function FaqCatalogue({ children }: { children?: ReactNode }) {
  const listRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [here, setHere] = useState(DRAWERS[0].id);
  const words = useMemo(() => wordsOf(query), [query]);
  const foundIn = (d: Drawer) => d.questions.filter((q) => mentions(q, words)).length;
  const found = DRAWERS.reduce((n, d) => n + foundIn(d), 0);
  // Never an empty drawer pulled out: the first one with a card found takes its place.
  const holding = DRAWERS.filter(foundIn).map((d) => d.id);
  const pulled = holding.indexOf(here) < 0 ? holding[0] : here;
  // The count says what is really looked for: every word, not the phrase.
  const asked = words.length > 2 ? "all these words" : query.trim().split(/\s+/).map((w) => `\u201c${w}\u201d`).join(" and ");
  useMarkedWords(listRef, words);

  // A link to a question opens it.
  useEffect(() => {
    const open = () => {
      const card = cardOf(hashId());
      if (!card) return;
      setQuery("");
      const late = !card.open;
      card.open = true;
      if (late) requestAnimationFrame(() => document.getElementById(hashId())?.scrollIntoView({ block: "start" }));
    };
    open();
    // Typed before the page was ready.
    if (inputRef.current?.value) setQuery(inputRef.current.value);
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);

  // Which drawer is being read, and what a click on a card does besides opening it.
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const watch = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setHere(e.target.id)),
      { rootMargin: "-32% 0px -60%" },
    );
    list.querySelectorAll(".faq-drawer").forEach((el) => watch.observe(el));
    const onClick = (e: Event) => {
      const summary = e.target instanceof Element ? e.target.closest("summary") : null;
      if (summary?.parentElement instanceof HTMLDetailsElement) slideAlong(summary.parentElement);
    };
    // The address bar always names the card last opened, so it can be copied (toggle does not bubble).
    const onToggle = (e: Event) => {
      if (!(e.target instanceof HTMLDetailsElement)) return;
      const id = e.target.querySelector(".drawer__answer")?.id;
      const url = e.target.open ? `#${id}` : hashId() === id ? window.location.pathname + window.location.search : null;
      if (url && url !== window.location.hash) window.history.replaceState(window.history.state, "", url);
    };
    list.addEventListener("click", onClick);
    list.addEventListener("toggle", onToggle, true);
    return () => {
      watch.disconnect();
      list.removeEventListener("click", onClick);
      list.removeEventListener("toggle", onToggle, true);
    };
  }, []);

  const go = (event: MouseEvent<HTMLAnchorElement>, id: string) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    setQuery("");
    setHere(id);
    // After the whole drawer is back on the page.
    requestAnimationFrame(() => {
      const drawer = document.getElementById(id);
      if (!drawer) return;
      window.history.pushState(window.history.state, "", `#${id}`);
      void flyTo(drawer, -104).then(() => document.getElementById(`${id}-title`)?.focus({ preventScroll: true }));
    });
  };

  const type = (value: string) => {
    const list = listRef.current;
    if (list && wordsOf(value).length) {
      const wide = window.matchMedia("(min-width: 1024px)").matches;
      const goal = wide ? list : formRef.current;
      const top = list.getBoundingClientRect().top;
      if (wide && top < 104) {
        // Read further down: the list is about to get short, and its foot would pull the slip off the screen.
        window.scrollTo({ top: window.scrollY + top - 104, behavior: "instant" });
      } else if (goal && !words.length && goal.getBoundingClientRect().top > window.innerHeight * 0.4) {
        // The first letter: bring what is found next to the slip (wide) or right under it.
        void flyTo(goal, -104);
      }
    }
    setQuery(value);
  };

  const toFirst = (event: FormEvent) => {
    event.preventDefault();
    const first = listRef.current?.querySelector<HTMLElement>(".faq-drawer:not([hidden]) .drawer__slot:not([hidden]) summary");
    if (!first || !words.length) return;
    first.focus({ preventScroll: true });
    void flyTo(first, -200);
  };

  const clear = () => {
    setQuery("");
    inputRef.current?.focus();
  };

  return (
    <div className="page-wrap faq">
      <div className="faq__side">
        <div className="faq__stand">
          <Cabinet here={pulled} words={words} onGo={go} />
          <form ref={formRef} role="search" className="faq-find" onSubmit={toFirst}>
            <div className="paper faq-find__slip">
              <label htmlFor="faq-find">Find a word</label>
              <div className="faq-find__line">
                <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" strokeWidth="2.2" strokeLinecap="round">
                  <circle cx="8.5" cy="8.5" r="5.75" />
                  <path d="m13 13 4.5 4.5" />
                </svg>
                <input
                  ref={inputRef}
                  id="faq-find"
                  type="search"
                  value={query}
                  onChange={(e) => type(e.target.value)}
                  autoComplete="off"
                  placeholder="such as refund"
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
                  ? `${QUESTION_COUNT} questions in ${DRAWERS.length} drawers`
                  : found === 0
                    ? `None of the ${QUESTION_COUNT} cards mentions ${asked}.`
                    : `${found} of ${QUESTION_COUNT} cards ${found === 1 ? "mentions" : "mention"} ${asked}.`}
              </p>
            </div>
          </form>
          {/* The slip only works with the script. */}
          <noscript>
            <style>{".faq-find{display:none}"}</style>
          </noscript>
        </div>
      </div>
      <div ref={listRef} className="faq__list">
        {DRAWERS.map((d) => (
          <OpenDrawer key={d.id} drawer={d} words={words} />
        ))}
        {found === 0 ? (
          <div className="paper faq-none">
            <p>No question or answer has these words. A shorter word may find one.</p>
            <button type="button" onClick={clear}>
              Show all {QUESTION_COUNT} questions
            </button>
          </div>
        ) : null}
      </div>
      {children}
    </div>
  );
}
