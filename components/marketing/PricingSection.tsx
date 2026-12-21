import Link from "next/link";
import { SignUpButton } from "@clerk/nextjs";
import { MARKETING_COLORS as C, MARKETING_FONT as F } from "./tokens";
import Reveal from "./Reveal";
import WaitlistForm from "./WaitlistForm";
import { NearbyMatchSpotlight } from "./NearbyMatchFeature";
import { FOUNDING_LIST_CTA } from "./roadmapData";
import { Eyebrow, Lede, SectionTitle, StatusTag, buttonProps } from "./ui";

/**
 * components/marketing/PricingSection.tsx
 *
 * The plan overview. It is rendered on the homepage (#pricing) and at the
 * top of /pricing. Payments are not live, so nothing here can be bought:
 * Free is a Clerk sign-up, Pro and Max show their sample dashboards and a
 * waitlist that stays closed until NEXT_PUBLIC_WAITLIST_ENDPOINT is set.
 *
 * Any feature that needs live data or isn't built yet carries a "Planned"
 * tag in the row itself (design brief §6.1, fixes C29 to C31). The Free
 * card says what an account does today: sign-up works, evaluations run on
 * the public sample demo, and the monthly limit is not enforced yet.
 *
 * Two variants:
 * - "section" (default): the stand-alone section at the top of /pricing,
 *   with its own h2 and the CSS Reveal. No GSAP import, so /pricing stays
 *   at +0 KB.
 * - "body": the body of homepage chapter 07 (chapters/ChPricing.tsx). The
 *   chapter opener carries the h2 and id="pricing"; the old headline drops
 *   to an h3; the cards carry data-rise for the chapter's StaggerRise; the
 *   compact Nearby Match card sits under the Max card (build-spec D8).
 */

type Feature = { label: string; planned?: boolean };

type Plan = {
  id: "free" | "pro" | "max";
  name: string;
  price: string;
  blurb: string;
  features: Feature[];
  demo?: string;
};

const PLANS: Plan[] = [
  {
    id: "free",
    name: "Free",
    price: "$0",
    blurb: "See how Evalative thinks before you pay anything.",
    features: [
      { label: "The public sample demo, on a sample home" },
      { label: "3 evaluations a month once real market data launches", planned: true },
      { label: "The four-part verdict" },
      { label: "Confidence score on every answer" },
    ],
  },
  {
    id: "pro",
    name: "Pro",
    price: "$9.99",
    blurb: "The full financial picture behind each decision.",
    features: [
      { label: "Financial and ROI modeling" },
      { label: "Comparative market analysis" },
      { label: "What-if scenario builder" },
      { label: "Neighborhood analytics" },
      { label: "PDF report export", planned: true },
    ],
    demo: "/demo-dashboard-pro",
  },
  {
    id: "max",
    name: "Max",
    price: "$19.99",
    blurb: "For owners weighing bigger projects and capital moves.",
    features: [
      { label: "Everything in Pro" },
      { label: "Dynamic renovation ROI with material and labor costs", planned: true },
      { label: "Capital decision engine with confidence scoring" },
      { label: "Micro-market sensitivity and rate tracking", planned: true },
      { label: "Nearby Match", planned: true },
    ],
    demo: "/demo-dashboard-max",
  },
];

function PlannedTag({ onDark }: { onDark: boolean }) {
  return (
    <span
      className="shrink-0 whitespace-nowrap uppercase"
      style={{ fontFamily: F.mono, fontSize: "12px", fontWeight: 500, letterSpacing: "0.06em", lineHeight: 1.3, color: onDark ? C.gold : C.goldText }}
    >
      Planned
    </span>
  );
}

function FeatureRow({ feature, onDark }: { feature: Feature; onDark: boolean }) {
  const fg = onDark ? C.onDark : C.ink;
  const rule = onDark ? C.navyHairline : C.hairlineOnLight;
  return (
    <li className="flex items-start gap-3 py-2.5" style={{ borderTop: `1px solid ${rule}`, fontFamily: F.sans, fontSize: "14px", lineHeight: 1.5, color: fg }}>
      {feature.planned ? (
        // An open ring, not a check: planned rows are not included yet.
        <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" className="mt-[3px] shrink-0">
          <circle cx="7" cy="7" r="4.25" fill="none" stroke={onDark ? C.onDarkMuted : C.inkMuted} strokeWidth="1.2" />
        </svg>
      ) : (
        <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" className="mt-[3px] shrink-0">
          <path d="m2.5 7.2 2.8 2.8 6.2-6.4" fill="none" stroke={onDark ? C.gold : C.goldText} strokeWidth="1.6" />
        </svg>
      )}
      <span className="flex min-w-0 flex-1 items-baseline gap-2">
        <span>{feature.label}</span>
        {feature.planned && (
          <>
            <span aria-hidden="true" className="min-w-[12px] flex-1 border-b border-dotted" style={{ borderColor: onDark ? C.onDarkMuted : C.inputBorder }} />
            <PlannedTag onDark={onDark} />
          </>
        )}
      </span>
    </li>
  );
}

export default function PricingSection({ variant = "section" }: { variant?: "section" | "body" }) {
  const body = variant === "body";
  const intro = body ? (
    // Chapter 07 body: the chapter opener (ChPricing) carries the h2; the old headline drops to an h3.
    <div className="grid gap-5 lg:grid-cols-2 lg:items-end lg:gap-6">
      <h3 style={{ fontFamily: F.display, fontWeight: 600, fontSize: "clamp(1.375rem, 1.2rem + 0.6vw, 1.625rem)", lineHeight: 1.2, color: C.ink, textWrap: "balance" }}>
        Simple plans. <span style={{ color: C.inkMuted }}>Nothing is charged today.</span>
      </h3>
      <Lede className="max-w-[56ch] lg:justify-self-end">
        Payments aren&apos;t live yet. Free accounts work now on sample data; Pro and Max open after real market data and payments are in place.
      </Lede>
    </div>
  ) : (
    <Reveal className="grid gap-6 lg:grid-cols-2 lg:items-end">
      <div>
        <Eyebrow>Pricing</Eyebrow>
        <SectionTitle id="pricing-title" className="mt-5">
          Simple plans. <span style={{ color: C.inkMuted }}>Nothing is charged today.</span>
        </SectionTitle>
      </div>
      <Lede className="max-w-[56ch] lg:justify-self-end">
        Payments aren&apos;t live yet. Free accounts work now on sample data; Pro and Max open after real market data and payments are in place.
      </Lede>
    </Reveal>
  );

  const cards = (
    <div className={`grid grid-cols-1 gap-4 lg:grid-cols-3 lg:gap-6 ${body ? "mt-10" : "mt-12"}`}>
      {PLANS.map((p, i) => {
        const dark = p.id === "pro";
        const fg = dark ? C.onDark : C.ink;
        const muted = dark ? C.onDarkMuted : C.inkMuted;
        const cardClass = `flex flex-col p-6 sm:p-8 ${dark ? "mk-focus-dark" : ""}`;
        const cardStyle = {
          backgroundColor: dark ? C.ink : C.white,
          border: `1px solid ${dark ? C.ink : C.hairlineOnLight}`,
          borderTop: dark ? `2px solid ${C.gold}` : `1px solid ${C.hairlineOnLight}`,
          borderRadius: 2,
        };
        const content = (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 style={{ fontFamily: F.display, fontSize: "28px", fontWeight: 600, lineHeight: 1.2, color: fg }}>{p.name}</h3>
              {p.id === "free" ? <StatusTag tone="sample" /> : <StatusTag tone="soon" onDark={dark}>Not on sale yet</StatusTag>}
            </div>
            <p className="mt-2 lg:min-h-[48px]" style={{ fontFamily: F.sans, fontSize: "15px", lineHeight: 1.55, color: muted }}>
              {p.blurb}
            </p>
            {/* Plan prices never count up (build-spec §3.4). */}
            <p className="mt-6 flex items-baseline gap-1">
              <span style={{ fontFamily: F.mono, fontSize: "44px", fontWeight: 500, lineHeight: 1, letterSpacing: "-0.02em", color: fg, fontVariantNumeric: "tabular-nums" }}>{p.price}</span>
              {p.id !== "free" && <span style={{ fontFamily: F.mono, fontSize: "14px", color: muted }}>/mo</span>}
            </p>
            <ul className="mt-8 flex-1" aria-label={`${p.name} features`}>
              {p.features.map((f) => (
                <FeatureRow key={f.label} feature={f} onDark={dark} />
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
                  <p className="text-[13px] leading-relaxed" style={{ fontFamily: F.sans, color: C.inkMuted }}>
                    No card needed. Sign-up works today; evaluations still run on the public sample demo, and plan
                    limits aren&apos;t enforced yet.
                  </p>
                </>
              ) : (
                <>
                  {p.demo && (
                    <Link
                      href={p.demo}
                      className="link-sweep inline-flex min-h-[44px] items-center self-start text-[15px]"
                      style={{ fontFamily: F.sans, fontWeight: 600, color: fg }}
                    >
                      {/* One flex item, so the text wraps as a line; the last word and the arrow stay together. */}
                      <span>
                        Explore the sample {p.name}
                        {"\u00A0"}
                        <span className="whitespace-nowrap">dashboard →</span>
                      </span>
                    </Link>
                  )}
                  {body ? (
                    // Homepage: one disabled form only (FoundingOffer below), not three stacked dead inputs.
                    <p className="m-0 text-[15px] leading-relaxed" style={{ fontFamily: F.sans, color: muted }}>
                      Launch updates →{" "}
                      <a href="#founding-list" className="link-sweep whitespace-nowrap" style={{ fontWeight: 600, color: fg }}>
                        {FOUNDING_LIST_CTA}
                      </a>
                    </p>
                  ) : (
                    <WaitlistForm plan={p.id} onDark={dark} compact />
                  )}
                </>
              )}
            </div>
          </>
        );
        // Body (chapter 07): plain cards marked data-rise; ChPricing's StaggerRise brings them in.
        // Section (/pricing): the old CSS Reveal, so that route never loads the GSAP stack.
        return body ? (
          <div key={p.id} data-rise="" className={cardClass} style={cardStyle}>
            {content}
          </div>
        ) : (
          <Reveal key={p.id} delayMs={i * 60} className={cardClass} style={cardStyle}>
            {content}
          </Reveal>
        );
      })}
      {body ? (
        // D8: Nearby Match is kept as a small "Coming next" card under the Max card.
        <div data-rise="" className="lg:col-start-3">
          <NearbyMatchSpotlight compact className="h-full" />
        </div>
      ) : null}
    </div>
  );

  const footnote = (
    <p className="mt-8 uppercase" style={{ fontFamily: F.mono, fontSize: "12px", letterSpacing: "0.06em", lineHeight: 1.5, color: C.inkMuted }}>
      Payments are not live. Terms will be published before anyone is charged, and nothing is charged without a clear checkout step.
    </p>
  );

  if (body) {
    return (
      <div>
        {intro}
        {cards}
        {footnote}
      </div>
    );
  }

  return (
    <section id="pricing" aria-labelledby="pricing-title" className="w-full" style={{ backgroundColor: C.white }}>
      <div className="mx-auto w-full max-w-[1200px] px-5 py-[72px] sm:px-8 md:py-24 lg:px-12 xl:py-32">
        {intro}
        {cards}
        {footnote}
      </div>
    </section>
  );
}
