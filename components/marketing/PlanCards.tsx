// components/marketing/PlanCards.tsx
//
// The five ways to use Evalative (plans/data.ts), on the homepage and on
// /pricing. Pro and Max can't be bought yet: their buttons open the samples.

import Link from "next/link";
import DashboardLink from "./DashboardLink";
import { OFFERS, PLANS } from "./plans/data";

function Lines({ lines }: { lines: readonly string[] }) {
  return (
    <ul className="check-list">
      {lines.map((line) => (
        <li key={line}>{line}</li>
      ))}
    </ul>
  );
}

/** `heading`: the level that follows the title above the cards. */
export default function PlanCards({ heading: Heading = "h3" }: { heading?: "h2" | "h3" }) {
  return (
    <div className="plans">
      <ul className="plans__row">
        {PLANS.map(({ id, name, price, blurb, features, demo }) => (
          <li key={id} className="plan">
            <Heading>{name}</Heading>
            <p className="plan__price">
              <strong>{price}</strong> {demo ? "a month" : "no charge"}
            </p>
            <p className="plan__for">{blurb}</p>
            <Lines lines={features} />
            {demo ? (
              <DashboardLink href={demo} className="btn btn--secondary">
                Explore the {name} sample
              </DashboardLink>
            ) : (
              <Link href="/#demo" className="btn btn--secondary">
                View a sample comparison
              </Link>
            )}
            <p className="plan__note">{demo ? "The sample is free to open, without an account." : "No account needed."}</p>
          </li>
        ))}
      </ul>
      <ul className="plans__row plans__row--offers">
        {OFFERS.map(({ id, name, price, priceNote, blurb, features, action, note }) => (
          <li key={id} className="plan">
            <Heading>{name}</Heading>
            <p className="plan__price">
              <strong>{price}</strong> {priceNote}
            </p>
            <p className="plan__for">{blurb}</p>
            <Lines lines={features} />
            <Link href={action.href} className="btn btn--secondary">
              {action.label}
            </Link>
            <p className="plan__note">{note}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
