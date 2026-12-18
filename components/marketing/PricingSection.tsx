"use client";

import Link from "next/link";
import { SignUpButton } from "@clerk/nextjs";
import { MARKETING_COLORS as C, MARKETING_FONT as F } from "./tokens";
import Reveal from "./Reveal";
import WaitlistForm from "./WaitlistForm";
import { Eyebrow, Lede, SectionTitle, StatusTag, buttonProps } from "./ui";

/**
 * components/marketing/PricingSection.tsx
 *
 * Static plan overview for the homepage. Payments are not live, so Pro
 * and Max lead to the waitlist (closed until an endpoint is configured)
 * and to their sample dashboards. The /pricing page keeps Clerk's table.
 */
const PLANS = [
  {
    id: "free",
    name: "Free",
    price: "$0",
    period: "",
    blurb: "See how Evalative thinks before you pay anything.",
    features: ["3 evaluations", "The four-part verdict", "Confidence score on every answer"],
    demo: null as null | string,
  },
  {
    id: "pro",
    name: "Pro",
    price: "$9.99",
    period: "/month",
    blurb: "The full financial picture behind each decision.",
    features: ["Financial and ROI modeling", "Comparative market analysis", "What-if scenario builder", "Neighborhood analytics", "Report export"],
    demo: "/demo-dashboard-pro",
  },
  {
    id: "max",
    name: "Max",
    price: "$19.99",
    period: "/month",
    blurb: "For owners weighing bigger projects and capital moves.",
    features: ["Everything in Pro", "Dynamic renovation ROI with material and labor costs", "Capital decision engine with confidence scoring", "Micro-market sensitivity and rate tracking"],
    demo: "/demo-dashboard-max",
  },
] as const;

export default function PricingSection() {
  return (
    <section id="pricing" aria-labelledby="pricing-title" className="w-full" style={{ backgroundColor: C.white }}>
      <div className="mx-auto w-full max-w-7xl px-5 py-20 sm:px-8 sm:py-28 lg:px-12">
        <Reveal className="grid gap-6 lg:grid-cols-2 lg:items-end">
          <div>
            <Eyebrow>Plans</Eyebrow>
            <SectionTitle id="pricing-title" className="mt-5">
              Start free. Upgrade when it earns its keep.
            </SectionTitle>
          </div>
          <Lede className="max-w-[460px] lg:justify-self-end">
            Payments are not live yet, so nothing is charged today. Pro and Max open to the waitlist first.
          </Lede>
        </Reveal>

        <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-3 lg:gap-0" style={{ borderTop: `1px solid ${C.ink}` }}>
          {PLANS.map((p, i) => {
            return (
              <Reveal
                key={p.id}
                delayMs={i * 80}
                className={`flex flex-col px-0 pt-8 lg:px-8 lg:first:pl-0 ${i > 0 ? "mt-10 border-t lg:mt-0 lg:border-l lg:border-t-0" : ""}`}
                style={{ borderColor: C.hairlineOnLight }}
              >
                <div className="flex items-center justify-between gap-3">
                  <h3 style={{ fontFamily: F.display, fontSize: "28px", fontWeight: 600, color: C.ink }}>{p.name}</h3>
                  {p.id === "free" ? <StatusTag tone="sample" /> : <StatusTag tone="soon">Waitlist</StatusTag>}
                </div>
                <p className="mt-2 min-h-[48px]" style={{ fontFamily: F.sans, fontSize: "15px", lineHeight: 1.55, color: C.inkMuted }}>
                  {p.blurb}
                </p>
                <p className="mt-6 flex items-baseline gap-1">
                  <span style={{ fontFamily: F.display, fontSize: "48px", fontWeight: 600, lineHeight: 1, color: C.ink, fontVariantNumeric: "lining-nums" }}>{p.price}</span>
                  <span style={{ fontFamily: F.sans, fontSize: "14px", color: C.inkMuted }}>{p.period}</span>
                </p>
                <ul className="mt-8 flex-1">
                  {p.features.map((f) => (
                    <li key={f} className="grid grid-cols-[18px_1fr] gap-3 py-2.5" style={{ borderTop: `1px solid ${C.hairlineOnLight}`, fontFamily: F.sans, fontSize: "14px", lineHeight: 1.5, color: C.ink }}>
                      <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" className="mt-[3px]">
                        <path d="m2.5 7.2 2.8 2.8 6.2-6.4" fill="none" stroke={C.goldText} strokeWidth="1.6" />
                      </svg>
                      {f}
                    </li>
                  ))}
                </ul>
                <div className="mt-8 flex flex-col gap-3">
                  {p.id === "free" ? (
                    <>
                      <SignUpButton mode="modal">
                        <button type="button" {...buttonProps("ink", "w-full")}>
                          Create a free account
                        </button>
                      </SignUpButton>
                      <p className="text-[13px]" style={{ fontFamily: F.sans, color: C.inkMuted }}>
                        During the prototype, evaluations run on sample data.
                      </p>
                    </>
                  ) : (
                    <>
                      <WaitlistForm plan={p.id} compact />
                      {p.demo && (
                        <Link href={p.demo} className="link-sweep self-start text-[14px]" style={{ fontFamily: F.sans, fontWeight: 500, color: C.ink }}>
                          Explore the sample {p.name} dashboard →
                        </Link>
                      )}
                    </>
                  )}
                </div>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
