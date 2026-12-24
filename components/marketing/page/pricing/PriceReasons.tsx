// components/marketing/page/pricing/PriceReasons.tsx
//
// "Why we priced it this way": three reasons, set as text and nothing else.

import LineReveal from "../../motion/LineReveal";
import StaggerRise from "../../motion/StaggerRise";

const REASONS: { title: string; body: string }[] = [
  {
    title: "We take no commissions",
    body:
      "We don't sell homes, loans or renovations, and nobody pays us to send you to them. Pro and Max are priced for one household. Professionals get pricing of their own.",
  },
  {
    title: "Try it before you pay",
    body:
      "See how it works before you spend anything. Both sample dashboards are open to everyone, and you can type in your own numbers.",
  },
  {
    title: "Why the plans are monthly",
    body:
      "Prices, rents and mortgage rates change, and so can the right answer. With a monthly plan you can change a number and check again before you act.",
  },
];

export default function PriceReasons() {
  return (
    <section aria-labelledby="thinking-title" className="wrap pricing-why">
      <h2 id="thinking-title" className="title">
        <LineReveal text="Why we priced it this way" />
      </h2>
      <StaggerRise>
        <div data-rise="" className="pricing-why__text">
          {REASONS.map((r) => (
            <div key={r.title}>
              <h3 className="title title--sm">{r.title}</h3>
              <p>{r.body}</p>
            </div>
          ))}
        </div>
      </StaggerRise>
    </section>
  );
}
