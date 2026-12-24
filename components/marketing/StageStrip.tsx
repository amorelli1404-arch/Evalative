/**
 * components/marketing/StageStrip.tsx
 *
 * What the visitor is looking at, in one line. No counts, no revenue, no team
 * details. No motion.
 *
 * The status line directly under the homepage cover's first screen (styles:
 * cover/cover.css). It is not a section and has no h2: a labelled group around
 * a <dl>, "Not financial advice" and the "What you can do today" link.
 */

/** In reading order. */
const ITEMS: { k: string; v: string }[] = [
  { k: "Shown here", v: "A sample home" },
  { k: "Price", v: "Free to try" },
  { k: "Photo", v: "Los Angeles, not the sample home" },
];

export default function StageStrip() {
  return (
    <div role="group" aria-label="What to know today" className="cover-status" data-quiet="">
      <dl>
        {ITEMS.map((item) => (
          <div key={item.k}>
            <dt>{item.k}</dt>
            <dd>{item.v}</dd>
          </div>
        ))}
      </dl>
      <span>Not financial advice</span>
      <a href="#works-today">What you can do today</a>
    </div>
  );
}
