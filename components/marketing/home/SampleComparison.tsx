"use client";

/**
 * components/marketing/home/SampleComparison.tsx
 *
 * Four questions about the sample home, one at a time: the answer, a chart, the
 * main reason and the assumptions. A link can open it on one question:
 * /?decision=sell_vs_rent#demo. Without JavaScript all four stand below each other.
 */

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import DashboardLink from "../DashboardLink";
import Bars from "./Bars";
import type { Comparison } from "./comparisons";

/** The names used in links from before the four comparisons had the dashboard's own. */
const OLD_NAMES: Record<string, string> = { renovation_evaluation: "renovate_vs_sell" };

export default function SampleComparison({ comparisons }: { comparisons: readonly Comparison[] }) {
  const [chosen, setChosen] = useState<string>(comparisons[0].id);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    const read = () => {
      const asked = new URLSearchParams(window.location.search).get("decision") ?? "";
      const id = OLD_NAMES[asked] ?? asked;
      if (comparisons.some((comparison) => comparison.id === id)) setChosen(id);
    };
    read();
    window.addEventListener("popstate", read);
    return () => window.removeEventListener("popstate", read);
  }, [comparisons]);

  const onKeyDown = (event: KeyboardEvent, at: number) => {
    const last = comparisons.length - 1;
    const next = { ArrowRight: at === last ? 0 : at + 1, ArrowLeft: at === 0 ? last : at - 1, Home: 0, End: last }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setChosen(comparisons[next].id);
    tabs.current[next]?.focus();
  };

  return (
    <div className="compare">
      <noscript>
        <style>{".compare__panel[hidden]{display:grid!important}.compare__tabs{display:none!important}"}</style>
      </noscript>
      <div role="tablist" aria-label="Choose a question" className="compare__tabs">
        {comparisons.map(({ id, tab }, at) => (
          <button
            key={id}
            ref={(element) => void (tabs.current[at] = element)}
            type="button"
            role="tab"
            id={`compare-tab-${id}`}
            aria-controls={`compare-panel-${id}`}
            aria-selected={chosen === id}
            tabIndex={chosen === id ? 0 : -1}
            onClick={() => setChosen(id)}
            onKeyDown={(event) => onKeyDown(event, at)}
          >
            {tab}
          </button>
        ))}
      </div>
      {comparisons.map((comparison) => (
        <div
          key={comparison.id}
          role="tabpanel"
          id={`compare-panel-${comparison.id}`}
          aria-labelledby={`compare-tab-${comparison.id}`}
          hidden={chosen !== comparison.id}
          className="compare__panel"
        >
          <div className="compare__result">
            <h3>{comparison.question}</h3>
            <p className="compare__answer">
              <strong>{comparison.answer}</strong> <span>{comparison.difference}</span>
            </p>
            <Bars bars={comparison.bars} measure={comparison.measure} />
            <p>{comparison.reason}</p>
          </div>
          <div className="compare__basis">
            <h4>Main assumptions</h4>
            <ul className="plain-list">
              {comparison.assumptions.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            <h4>What the answer depends on most</h4>
            <p>{comparison.depends}</p>
            <DashboardLink href={comparison.href} className="btn btn--secondary">
              Explore this sample
            </DashboardLink>
          </div>
        </div>
      ))}
    </div>
  );
}
