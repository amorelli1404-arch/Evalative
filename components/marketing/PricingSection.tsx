"use client";

import DashboardLink from "./DashboardLink";
import { useRef } from "react";
import { SignUpButton } from "@clerk/nextjs";
import { useSeen } from "./cards/useSeen";
import { FOUNDING_LIST_CTA } from "./roadmapData";
import { StatusTag, buttonProps } from "./ui";
import { PLANS, type Plan } from "./plans/data";
import "./pricing.css";

/**
 * components/marketing/PricingSection.tsx
 *
 * The three plans, on the homepage (chapter 06) and on /pricing: one sheet of
 * glass with three open columns. The heading above it, and the waitlist below
 * it, belong to the page.
 *
 * Payments are not live, so nothing here can be bought: Free is a Clerk
 * sign-up, Pro and Max show their sample dashboards. Every feature is one line
 * with its state at the end, in words: whatever needs live data or isn't built
 * yet says "Planned". The Free column says what an account does today: sign-up
 * works, evaluations run on the public sample demo, and the monthly limit is
 * not enforced yet.
 *
 * The columns share their rows (subgrid, pricing.css), so names, prices, lines
 * and actions stand level. The sheet rises once, as a whole; prices never move.
 */

function Action({ plan }: { plan: Plan }) {
  if (plan.demo) {
    return (
      <DashboardLink href={plan.demo} className="text-link">
        Explore the sample {plan.name} dashboard
      </DashboardLink>
    );
  }
  return (
    <SignUpButton mode="modal">
      <button type="button" {...buttonProps("gold")}>
        <span>Create a free account</span>
      </button>
    </SignUpButton>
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
          <li key={f.label} data-planned={f.planned ? "" : undefined}>
            <span>{f.label}</span> <span className="tier__state">{f.planned ? "Planned" : "Included"}</span>
          </li>
        ))}
      </ul>
      <div className="tier__foot">
        {plan.demo ? (
          <StatusTag tone="soon" onDark>
            Not on sale yet
          </StatusTag>
        ) : (
          <StatusTag tone="live" onDark>
            Works today on sample data
          </StatusTag>
        )}
        <Action plan={plan} />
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
      <div className="tiers__terms">
        <p>
          No card needed. Sign-up works today; evaluations still run on the public sample demo, and plan limits aren&apos;t enforced yet.
        </p>
        <p>
          <strong>Payments are not live.</strong> Terms will be published before anyone is charged, and nothing is charged without a clear
          checkout step.
        </p>
        <p>
          Launch updates:{" "}
          <a href="#founding-list" className="text-link">
            {FOUNDING_LIST_CTA}
          </a>
        </p>
      </div>
    </div>
  );
}
