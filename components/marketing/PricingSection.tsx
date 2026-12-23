"use client";

import Link from "next/link";
import DashboardLink from "./DashboardLink";
import { useRef } from "react";
import { SignUpButton } from "@clerk/nextjs";
import { useSeen } from "./cards/useSeen";
import { FOUNDING_LIST_CTA, WAITLIST_OPEN } from "./roadmapData";
import { StatusTag, buttonProps } from "./ui";
import { OFFERS, PLANS, type Offer, type Plan } from "./plans/data";
import "./pricing.css";

/**
 * components/marketing/PricingSection.tsx
 *
 * The plans, on the homepage (chapter 02) and on /pricing: one sheet of glass
 * with three open columns, and under them, in the same sheet, the two ways
 * without a subscription: a one-time report and Real Estate Professionals. The
 * heading above it, and the waitlist below it, belong to the page.
 *
 * Payments are not live, so nothing here can be bought, and the terms at the
 * foot say so: Free leads to the sample answers, Pro and Max open their sample
 * dashboards, and the two offers lead to an inquiry form. An account adds nothing to that yet, so signing up is a quiet
 * link in the terms. Every feature is one line, and can be tried today.
 *
 * The columns share their rows (subgrid, pricing.css), so names, prices, lines
 * and actions stand level. The sheet rises once, as a whole; prices never move.
 */

function Action({ plan }: { plan: Plan }) {
  if (plan.demo) {
    return (
      <DashboardLink href={plan.demo} className="text-link">
        Open the sample {plan.name} dashboard
      </DashboardLink>
    );
  }
  return (
    <Link href="/#demo" {...buttonProps("gold")}>
      <span>See a sample answer</span>
    </Link>
  );
}

function Tier({ plan }: { plan: Plan }) {
  const id = `tier-${plan.id}`;
  return (
    <article aria-labelledby={id} className="tier">
      <h3 id={id} className="tier__name">
        {plan.name}
      </h3>
      <p className="tier__price">
        <span className="figure">{plan.price}</span>
        {plan.demo ? <span> a month</span> : null}
      </p>
      <p className="tier__for">{plan.blurb}</p>
      <ul role="list" aria-label={`${plan.name} features`} className="tier__list">
        {plan.features.map((f) => (
          <li key={f}>{f}</li>
        ))}
      </ul>
      <div className="tier__foot">
        <StatusTag tone="live" onDark>
          {plan.demo ? "Free to try" : "Free to use"}
        </StatusTag>
        <Action plan={plan} />
      </div>
    </article>
  );
}

/** Bought once, or priced by agreement. Its button leads to a form, never to a checkout. */
function OfferTier({ offer }: { offer: Offer }) {
  const id = `tier-${offer.id}`;
  const button = buttonProps("outlineDark");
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
      <ul role="list" aria-label={`${offer.name} features`} className="tier__list">
        {offer.features.map((f) => (
          <li key={f}>{f}</li>
        ))}
      </ul>
      <div className="tier__foot">
        <Link href={offer.action.href} className={button.className} style={button.style}>
          <span>{offer.action.label}</span>
        </Link>
        <p className="tier__note">{offer.note}</p>
      </div>
    </article>
  );
}

export default function PricingSection() {
  const ref = useRef<HTMLDivElement>(null);
  useSeen(ref, 0.05); // it rises as soon as its edge is in view
  return (
    <div ref={ref} className="tiers glass">
      <div className="tiers__plans">
        {PLANS.map((plan) => (
          <Tier key={plan.id} plan={plan} />
        ))}
      </div>
      <div className="tiers__offers">
        {OFFERS.map((offer) => (
          <OfferTier key={offer.id} offer={offer} />
        ))}
      </div>
      <div className="tiers__terms">
        <p>
          <strong>No account needed.</strong> Open either dashboard with our sample home, or type in your own numbers. If you like, you can{" "}
          <SignUpButton mode="modal">
            <button type="button" className="text-link">
              create a free account
            </button>
          </SignUpButton>
          .
        </p>
        <p>
          <strong>Nothing is charged today.</strong> You can&apos;t buy Pro or Max yet, but both dashboards are free to use. Reports and professional pricing are
          arranged by email. You&apos;ll see the full terms before you ever pay.
        </p>
        <p>
          <strong>Sample data is labeled.</strong> The similar homes and the neighborhood facts are examples, not real listings or local data.
          {WAITLIST_OPEN ? (
            <>
              {" "}
              <a href="#founding-list" className="text-link">
                {FOUNDING_LIST_CTA}
              </a>
            </>
          ) : null}
        </p>
      </div>
    </div>
  );
}
