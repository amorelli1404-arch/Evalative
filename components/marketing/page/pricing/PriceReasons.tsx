// components/marketing/page/pricing/PriceReasons.tsx
//
// "Why we priced it this way": three reasons, set as text and nothing else.

import LineReveal from "../../motion/LineReveal";
import StaggerRise from "../../motion/StaggerRise";

const REASONS: { title: string; body: string }[] = [
  {
    title: "Independent by design",
    body:
      "We don't sell homes, loans or renovations, and we don't take commissions or referral fees. A clear, reasoned answer on a big property decision shouldn't depend on who you happen to know, so the plans are designed to be priced for an individual homeowner.",
  },
  {
    title: "Try it before you pay",
    body:
      "That's why the Free plan exists: an account with no card needed, so you can judge the method first. Today it runs on the sample demo; a limit of 3 evaluations a month is planned for when real market data launches. Paid plans aren't on sale yet, and their terms will be published before anyone is charged.",
  },
  {
    title: "Built to stay with you",
    body:
      "A single evaluation is a snapshot. Pro and Max are designed to stay with you as the market shifts, with monthly refreshes and a decision journal planned, so a verdict can be checked again before you act.",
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
