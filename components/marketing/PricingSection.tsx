"use client";

import Link from "next/link";
import DashboardLink from "./DashboardLink";
import { useRef, type ReactNode } from "react";
import { SignUpButton } from "@clerk/nextjs";
import { useSeen } from "./cards/useSeen";
import Fold from "./closing/Fold";
import { useFolds } from "./closing/useFolds";
import { whenServiceIsOn } from "../../lib/api/config";
import { FOUNDING_LIST_CTA, WAITLIST_OPEN } from "./roadmapData";
import { StatusTag, buttonProps } from "./ui";
import { OFFERS, PLANS, type Offer, type Plan } from "./plans/data";
import "./pricing.css";

/**
 * components/marketing/PricingSection.tsx
 *
 * The plans, on the homepage (chapter 02) and on /pricing: one sheet of glass
 * with two open columns, and under them, in the same sheet, the two ways
 * without a subscription: a one-time report and Real Estate Professionals. The
 * heading above it, and the waitlist below it, belong to the page.
 *
 * Payments are not live, so nothing here can be bought, and the terms at the
 * foot say so: Free leads to the sample answers, Evalative Max opens the sample
 * dashboard, and the two offers lead to an inquiry form. An account adds nothing to that yet, so signing up is a quiet
 * link in the terms. Every feature is one line, and can be tried today.
 *
 * The columns share their rows (subgrid, pricing.css), so names, prices, lines
 * and actions stand level. The sheet rises once, as a whole; prices never move.
 *
 * `brief` (the homepage): the name, the price, who it is for and the button. What
 * each one includes, and the words under each of the three terms, are a press
 * away (closing/Fold.tsx). Same plans, same prices, same terms.
 */

function Action({ plan }: { plan: Plan }) {
  if (plan.demo) {
    return (
      <DashboardLink href={plan.demo} className="text-link">
        Open the sample dashboard
      </DashboardLink>
    );
  }
  return (
    <Link href="/#demo" {...buttonProps("gold")}>
      <span>See a sample answer</span>
    </Link>
  );
}

/** What one gets. In the brief sheet it is folded, after the button. */
function Included({ name, features, children }: { name: string; features: string[]; children?: ReactNode }) {
  return (
    <Fold
      label={
        <>
          What&apos;s included<span className="sr-only">: {name}</span>
        </>
      }
    >
      <Features name={name} features={features} />
      {children}
    </Fold>
  );
}

function Features({ name, features }: { name: string; features: string[] }) {
  return (
    <ul role="list" aria-label={`${name} features`} className="tier__list">
      {features.map((f) => (
        <li key={f}>{f}</li>
      ))}
    </ul>
  );
}

function Tier({ plan, brief }: { plan: Plan; brief: boolean }) {
  const id = `tier-${plan.id}`;
  return (
    <article aria-labelledby={id} data-plan={plan.id} className="tier">
      <h3 id={id} className="tier__name">
        {plan.name}
      </h3>
      <p className="tier__price">
        <span className="figure">{plan.price}</span>
        {plan.demo ? <span> a month</span> : null}
      </p>
      <p className="tier__for">{plan.blurb}</p>
      {brief ? null : <Features {...plan} />}
      <div className="tier__foot">
        <StatusTag tone="live" onDark>
          {plan.demo ? "Free to try" : "Free to use"}
        </StatusTag>
        <Action plan={plan} />
      </div>
      {brief ? <Included {...plan} /> : null}
    </article>
  );
}

/** Bought once, or priced by agreement. Its button leads to a form, never to a checkout. */
function OfferTier({ offer, brief }: { offer: Offer; brief: boolean }) {
  const id = `tier-${offer.id}`;
  const button = buttonProps("outlineDark");
  const note = <p className="tier__note">{offer.note}</p>;
  return (
    <article aria-labelledby={id} className="tier tier--offer">
      <h3 id={id} className="tier__name">
        {offer.name}
      </h3>
      <p className="tier__price">
        <span className="figure">{offer.price}</span>
        <span> {offer.priceNote}</span>
      </p>
      <p className="tier__for">{offer.blurb}</p>
      {brief ? null : <Features {...offer} />}
      <div className="tier__foot">
        <Link href={offer.action.href} className={button.className} style={button.style}>
          <span>{offer.action.label}</span>
        </Link>
        {brief ? null : note}
      </div>
      {brief ? <Included {...offer}>{note}</Included> : null}
    </article>
  );
}

/** The three things to know before pressing anything. */
const TERMS: { says: string; more: ReactNode }[] = [
  {
    says: "No account needed.",
    more: (
      <>
        Open the sample dashboard with our sample home, or type in your own numbers. {whenServiceIsOn("To look up your home by its address,", "If you like, you can")}{" "}
        <SignUpButton mode="modal">
          <button type="button" className="text-link">
            create a free account
          </button>
        </SignUpButton>
        .
      </>
    ),
  },
  {
    says: "Nothing is charged today.",
    more: (
      <>
        You can&apos;t buy Evalative Max yet, but the sample dashboard is free to use. Reports and professional pricing are arranged by email. You&apos;ll see the full
        terms before you ever pay.
      </>
    ),
  },
  {
    says: "Sample data is labeled.",
    more: (
      <>
        {whenServiceIsOn("In the sample dashboard, the", "The")} similar homes and the neighborhood facts are examples, not real listings or local data.
        {WAITLIST_OPEN ? (
          <>
            {" "}
            <a href="#founding-list" className="text-link">
              {FOUNDING_LIST_CTA}
            </a>
          </>
        ) : null}
      </>
    ),
  },
];

function Terms({ brief }: { brief: boolean }) {
  return (
    <div className="tiers__terms">
      {TERMS.map(({ says, more }) =>
        brief ? (
          <Fold key={says} label={says}>
            <p>{more}</p>
          </Fold>
        ) : (
          <p key={says}>
            <strong>{says}</strong> {more}
          </p>
        ),
      )}
    </div>
  );
}

export default function PricingSection({ brief = false }: { brief?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useSeen(ref, 0.05); // it rises as soon as its edge is in view
  useFolds(ref);
  return (
    <div ref={ref} className={`tiers glass ${brief ? "tiers--brief" : ""}`}>
      <div className="tiers__plans">
        {PLANS.map((plan) => (
          <Tier key={plan.id} plan={plan} brief={brief} />
        ))}
      </div>
      <div className="tiers__offers">
        {OFFERS.map((offer) => (
          <OfferTier key={offer.id} offer={offer} brief={brief} />
        ))}
      </div>
      <Terms brief={brief} />
    </div>
  );
}
