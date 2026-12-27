"use client";

// components/marketing/independence/Steps.tsx
//
// "How it works" inside chapter 01: the three steps in one row, and beside the
// heading the tour, which goes through them on a sample home. The steps with
// the sample home's numbers are on /about (method/MethodScene.tsx).
//
// The id is an old chapter's: links to /#how-it-works land here.

import { useRef } from "react";
import { STEPS } from "../method/steps";
import { useStaggerRise } from "../motion/StaggerRise";
import TourButton from "../quick-tour/TourButton";

export default function Steps() {
  const rootRef = useRef<HTMLElement>(null);
  useStaggerRise(rootRef);
  return (
    <section ref={rootRef} id="how-it-works" aria-labelledby="how-it-works-title" className="ways">
      <div data-rise="" className="ind-head">
        <h3 id="how-it-works-title" tabIndex={-1} className="title">
          How it works
        </h3>
        <div className="ind-head__aside">
          <p className="lede">See it on our sample home, in about 45 seconds.</p>
          <TourButton className="text-link" />
        </div>
      </div>
      <ol data-rise="" role="list" className="ways__list">
        {STEPS.map(({ title, body }, i) => (
          <li key={title}>
            <span aria-hidden="true" className="figure ways__no">
              {i + 1}
            </span>
            <h4 className="title title--sm">{title}</h4>
            <p>{body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
