/**
 * components/marketing/StageStrip.tsx
 *
 * Who this is for, what it costs and what the visitor is looking at, in one
 * line. No motion.
 *
 * The status line directly under the homepage cover's first screen (styles:
 * cover/cover.css). It is not a section and has no h2: a labelled group around
 * a <dl>, "Not an appraisal" and the link to the questions.
 */

import { PLAN_PRICE } from "../../lib/plan";

/** In reading order. */
const ITEMS: readonly { k: string; v: string }[] = [
  { k: "For", v: "Real estate agencies" },
  { k: "Plan", v: `${PLAN_PRICE} a month, or custom pricing` },
  { k: "Shown here", v: "Sample valuation, made up" },
  { k: "Photo", v: "Los Angeles" },
];

export default function StageStrip() {
  return (
    <div role="group" aria-label="At a glance" className="cover-status" data-quiet="">
      <dl>
        {ITEMS.map((item) => (
          <div key={item.k}>
            <dt>{item.k}</dt>
            <dd>{item.v}</dd>
          </div>
        ))}
      </dl>
      <span>Not an appraisal</span>
      <a href="#faq">Common questions</a>
    </div>
  );
}
