// components/marketing/page/pricing/PriceReasons.tsx
//
// "Why we priced it this way": three reasons, set as text and nothing else.

import LineReveal from "../../motion/LineReveal";
import StaggerRise from "../../motion/StaggerRise";

const REASONS: { title: string; body: string }[] = [
  {
    title: "You pay us, and no one else does",
    body:
      "We don't sell homes, loans or renovations, and we don't take commissions or referral fees. That leaves subscriptions. A clear answer on a big decision shouldn't depend on who you happen to know, so we set the prices for one household, not for a company.",
  },
  {
    title: "Try it before you pay",
    body:
      "You should be able to see how it works before you spend anything. The quick demo and both sample dashboards are open to everyone, and you can type your own numbers into the dashboards. A free account needs no card.",
  },
  {
    title: "An answer you can check again",
    body:
      "Prices, rents and mortgage rates change, so an answer can go out of date. That's why the plans are monthly. For Pro and Max, we plan to update your figures about once a month and keep a dated record, so you can check a verdict again before you act.",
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
