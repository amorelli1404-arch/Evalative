"use client";

import Link from "next/link";
import { useRef } from "react";
import { BOOK_DEMO, PLAN_FEATURES, PLAN_MAX_AGENTS, PLAN_NAME, PLAN_PERIOD, PLAN_PRICE, SEE_SAMPLE } from "../../lib/plan";
import DashboardLink from "./DashboardLink";
import { useSeen } from "./cards/useSeen";
import { buttonProps } from "./ui";
import "./pricing.css";

/**
 * components/marketing/PricingSection.tsx
 *
 * The one plan (lib/plan.ts) on a sheet of glass, on the homepage and on
 * /pricing: its name, the price and the two buttons on the left, what it holds
 * on the right. The heading above it belongs to the page.
 *
 * Nothing can be bought on the site, and the sheet says so. The sheet rises
 * once, as a whole; the price never moves.
 */
export default function PricingSection() {
  const ref = useRef<HTMLDivElement>(null);
  useSeen(ref, 0.05); // it rises as soon as its edge is in view
  return (
    <div ref={ref} className="tiers glass">
      <article aria-labelledby="plan-name" className="tier">
        <div className="tier__side">
          <h3 id="plan-name" className="tier__name">
            {PLAN_NAME}
          </h3>
          <p className="tier__price">
            <span className="figure">{PLAN_PRICE}</span> <span>{PLAN_PERIOD}</span>
          </p>
          <p className="tier__for">Up to {PLAN_MAX_AGENTS} agents</p>
          <p className="tier__more">
            More than {PLAN_MAX_AGENTS}? You get custom pricing. Tell us how many agents you have.
          </p>
          <div className="tier__foot">
            <Link href={BOOK_DEMO.href} {...buttonProps("main")}>
              <span>{BOOK_DEMO.label}</span>
            </Link>
            <DashboardLink href={SEE_SAMPLE.href} className="text-link">
              {SEE_SAMPLE.label}
            </DashboardLink>
          </div>
          <p className="tier__note">You can&apos;t pay on this site. Book a demo and we reply by email.</p>
        </div>
        <ul role="list" aria-label="What the plan includes" className="tier__list">
          {PLAN_FEATURES.map((feature) => (
            <li key={feature}>{feature}</li>
          ))}
        </ul>
      </article>
    </div>
  );
}
