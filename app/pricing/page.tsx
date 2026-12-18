"use client";

import { useId, useState } from "react";
import Link from "next/link";
import Header from "../../components/marketing/Header";
import Footer from "../../components/marketing/Footer";
import PhotoCarousel, { type CarouselSlide } from "../../components/marketing/PhotoCarousel";
import PricingSection from "../../components/marketing/PricingSection";
import PlanHighlights from "../../components/marketing/PlanHighlights";
import { MARKETING_COLORS as C, MARKETING_FONT as F } from "../../components/marketing/tokens";
import { Eyebrow, buttonProps } from "../../components/marketing/ui";

/**
 * app/pricing/page.tsx
 *
 * Dedicated pricing page, separate from the embedded Pricing section on
 * the homepage. Both exist deliberately: the homepage section captures
 * on-page conversion for visitors already reading through the landing
 * page, while this page gives pricing its own shareable URL and room for
 * the plan comparison, the reasoning behind the plans and billing
 * questions.
 *
 * Honesty rules for this page: payments are not live, so nothing here can
 * be bought. Every row that is not built yet carries a "Planned" tag (as
 * in PricingSection), and the page makes no promises about money back,
 * stopping a plan or future prices: billing terms will be published
 * before anyone is charged.
 */

const SLIDES: CarouselSlide[] = [
  // Photo credit: John Fornander (@johnfo) on Unsplash
  { url: "https://images.unsplash.com/photo-1613977257363-707ba9348227?auto=format&fit=crop&w=1800&q=80", alt: "A modern home with a swimming pool" },
  // Photo credit: Michael Brown (@vettexan) on Unsplash
  { url: "https://images.unsplash.com/photo-1757359056339-22968344cce6?auto=format&fit=crop&w=1800&q=80", alt: "A modern home at dusk" },
];

const REASSURANCES = [
  "Nothing is charged today",
  "Paid plans aren't on sale yet",
  "Terms will be published before anyone is charged",
  "No commissions or referral fees",
];

// true = part of the plan and explorable today in the sample dashboards;
// false = not part of the plan; "planned" = part of the plan once built;
// an object shows text, optionally marked planned. Prices are deliberately
// absent here: they are shown once, in the PricingSection plan cards at
// the top of this page.
type CompareValue = boolean | "planned" | { text: string; planned?: boolean };

const COMPARE_ROWS: { feature: string; free: CompareValue; pro: CompareValue; max: CompareValue }[] = [
  {
    feature: "Evaluations (sample data during the prototype)",
    free: { text: "3 a month", planned: true },
    pro: { text: "Unlimited", planned: true },
    max: { text: "Unlimited", planned: true },
  },
  { feature: "Deep-dive dashboard (sample today)", free: false, pro: true, max: true },
  { feature: "Financial and ROI modeling", free: false, pro: true, max: true },
  { feature: "What-if scenario builder", free: false, pro: true, max: true },
  { feature: "Capital decision engine with confidence scoring", free: false, pro: false, max: true },
  { feature: "Properties tracked", free: false, pro: { text: "1", planned: true }, max: { text: "Up to 5", planned: true } },
  { feature: "Monthly refreshes", free: false, pro: "planned", max: "planned" },
  { feature: "Full Decision Journal history", free: false, pro: "planned", max: "planned" },
  { feature: "PDF report export", free: false, pro: "planned", max: "planned" },
  { feature: "Dynamic renovation ROI with material and labor costs", free: false, pro: false, max: "planned" },
  { feature: "Rate sensitivity tracking", free: false, pro: false, max: "planned" },
  { feature: "Nearby Match", free: false, pro: false, max: "planned" },
  { feature: "Quarterly deep-dive report", free: false, pro: false, max: "planned" },
  { feature: "Early access to new features", free: false, pro: false, max: "planned" },
];

function isPlanned(value: CompareValue): boolean {
  return value === "planned" || (typeof value === "object" && value.planned === true);
}

// A row is "Planned" as a whole when nothing in it exists yet.
function rowIsPlanned(row: (typeof COMPARE_ROWS)[number]): boolean {
  const cells = [row.free, row.pro, row.max].filter((v) => v !== false);
  return cells.length > 0 && cells.every(isPlanned);
}

const PRINCIPLES: { title: string; body: string }[] = [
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
      "A single evaluation is a snapshot. Pro and Max are designed to stay with you as the market shifts, with monthly refreshes and a decision journal on the roadmap, so a verdict can be checked again before you act.",
  },
];

// The billing questions from the FAQ page, kept short here.
const BILLING_FAQ: { question: string; answer: string }[] = [
  {
    question: "Do I need a credit card to start?",
    answer: "No. A free account needs no card. During the prototype, evaluations run on the sample demo; 3 evaluations a month are planned once real market data launches.",
  },
  {
    question: "Can I pay for Pro or Max today?",
    answer:
      "Not yet. Paid plans aren't on sale, so nothing is charged today. They will open once real market data and payments are in place.",
  },
  {
    question: "What will the billing terms be?",
    answer:
      "They aren't final yet. The full terms for paid plans, including how to stop a plan, will be published here before anyone is charged.",
  },
  {
    question: "Can I track multiple homes?",
    answer: "That is planned: Pro for one property, Max for up to five with a side-by-side view. It isn't built yet.",
  },
];

function SectionHeading({ eyebrow, title, id }: { eyebrow: string; title: string; id: string }) {
  return (
    <div className="flex flex-col items-center text-center mb-10">
      <Eyebrow className="mb-3">{eyebrow}</Eyebrow>
      <h2 id={id} style={{ fontFamily: F.display, fontSize: "24px", fontWeight: 600, color: C.ink, lineHeight: 1.25 }}>
        {title}
      </h2>
      <span aria-hidden="true" className="block mt-4" style={{ width: "32px", height: "1px", backgroundColor: C.gold }} />
    </div>
  );
}

function PlannedTag() {
  return (
    <span
      className="whitespace-nowrap uppercase"
      style={{ fontFamily: F.mono, fontSize: "12px", fontWeight: 500, letterSpacing: "0.06em", lineHeight: 1.3, color: C.goldText }}
    >
      Planned
    </span>
  );
}

function CompareCell({ value, showPlannedText }: { value: CompareValue; showPlannedText: boolean }) {
  if (typeof value === "object") {
    return (
      <span className="inline-flex flex-col items-center gap-0.5">
        <span className="text-[14px] font-semibold" style={{ fontFamily: F.sans, color: C.ink }}>
          {value.text}
        </span>
        {value.planned && (showPlannedText ? <PlannedTag /> : <span className="sr-only">(planned)</span>)}
      </span>
    );
  }
  if (value === "planned") {
    // An open ring, not a check: planned features are not included yet.
    return (
      <svg width="16" height="16" viewBox="0 0 14 14" className="inline-block" role="img" aria-label="Planned">
        <circle cx="7" cy="7" r="4.25" fill="none" stroke={C.inkMuted} strokeWidth="1.2" />
      </svg>
    );
  }
  if (value) {
    return (
      <svg width="16" height="16" viewBox="0 0 14 14" className="inline-block" role="img" aria-label="Included">
        <path d="m2.5 7.2 2.8 2.8 6.2-6.4" fill="none" stroke={C.goldText} strokeWidth="1.6" />
      </svg>
    );
  }
  return (
    <span role="img" aria-label="Not included" style={{ fontFamily: F.mono, color: C.inkMuted }}>
      –
    </span>
  );
}

function FaqRow({ question, answer, isOpen, onToggle }: { question: string; answer: string; isOpen: boolean; onToggle: () => void }) {
  const answerId = useId();
  return (
    <div style={{ borderBottom: `1px solid ${C.hairlineOnLight}` }}>
      <h3>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={isOpen}
          aria-controls={answerId}
          className="w-full min-h-[48px] flex items-center justify-between gap-4 py-4 text-left"
        >
          <span style={{ fontFamily: F.display, fontSize: "17px", fontWeight: 600, color: C.ink }}>{question}</span>
          <span
            aria-hidden="true"
            className="shrink-0 w-6 h-6 flex items-center justify-center transition-transform duration-200"
            style={{ color: C.goldText, transform: isOpen ? "rotate(45deg)" : "rotate(0deg)" }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </span>
        </button>
      </h3>
      {/* `hidden` keeps a collapsed answer out of the accessibility tree too. */}
      <div id={answerId} hidden={!isOpen}>
        <p className="pb-4 pr-8" style={{ fontFamily: F.sans, fontSize: "15px", lineHeight: 1.7, color: C.inkMuted }}>
          {answer}
        </p>
      </div>
    </div>
  );
}

export default function PricingPage() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const scrollToPlans = () => document.getElementById("pricing")?.scrollIntoView({ behavior: "smooth", block: "start" });
  const closingCta = buttonProps("gold", "mt-7 px-8");

  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:bg-white focus:px-4 focus:py-2">
        Skip to content
      </a>
      <Header />

      <main id="main" style={{ backgroundColor: C.white, minHeight: "100vh" }} className="flex flex-col items-center">
        <PhotoCarousel slides={SLIDES} minHeight="400px" overlayStrength="medium" priority>
          <div className="max-w-2xl mx-auto px-6 pt-28 pb-10 flex flex-col items-center text-center">
            <span className="block uppercase mb-3" style={{ fontFamily: F.mono, fontSize: "12px", fontWeight: 500, color: C.onDark, letterSpacing: "0.14em" }}>
              Pricing
            </span>
            <h1 className="text-3xl sm:text-4xl" style={{ fontFamily: F.display, fontWeight: 600, color: C.onDark, lineHeight: 1.25 }}>
              Priced so the answer is worth more than what you paid for it
            </h1>
            <span aria-hidden="true" className="block mt-5" style={{ width: "32px", height: "1px", backgroundColor: C.gold }} />
            <p className="mt-5 max-w-md text-sm sm:text-base leading-relaxed" style={{ fontFamily: F.sans, color: C.onDark }}>
              Start free: sign-up works today and the sample demo is open to everyone. Pro and Max are designed to keep watching the
              market for you; they will open once real market data and payments are in place.
            </p>
            <ul className="mt-7 flex flex-wrap items-center justify-center gap-2">
              {REASSURANCES.map((item) => (
                <li
                  key={item}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-sm text-[12px]"
                  style={{
                    fontFamily: F.sans,
                    color: C.onDark,
                    backgroundColor: "rgba(20,22,20,0.45)",
                    border: "1px solid rgba(247,245,239,0.28)",
                  }}
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={C.gold} strokeWidth="2.5" aria-hidden="true">
                    <path d="M5 13l4 4L19 7" />
                  </svg>
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </PhotoCarousel>

        <PricingSection />

        {/* Plan comparison */}
        <section aria-labelledby="compare-title" className="w-full max-w-4xl px-6 pt-14 pb-10">
          <SectionHeading id="compare-title" eyebrow="At a glance" title="Compare the plans" />

          <div className="relative overflow-x-auto -mx-6 px-6">
            <table className="w-full min-w-[560px] border-collapse">
              <caption className="sr-only">
                What the Free, Pro and Max plans include. Pro and Max are not on sale yet; rows marked Planned are not built yet.
              </caption>
              <thead>
                <tr>
                  <th scope="col" className="text-left pb-3 pr-4 w-[46%]">
                    <span className="sr-only">Feature</span>
                  </th>
                  {["Free", "Pro"].map((plan) => (
                    <th key={plan} scope="col" className="pb-3 px-3 text-center font-normal">
                      <span className="text-[12px] uppercase" style={{ fontFamily: F.mono, color: C.inkMuted, letterSpacing: "0.14em" }}>
                        {plan}
                      </span>
                    </th>
                  ))}
                  <th scope="col" className="py-3 px-3 text-center font-normal rounded-t-sm" style={{ backgroundColor: C.ink }}>
                    <span className="text-[12px] uppercase" style={{ fontFamily: F.mono, color: C.gold, letterSpacing: "0.14em" }}>
                      Max
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {COMPARE_ROWS.map((row) => {
                  const planned = rowIsPlanned(row);
                  return (
                    <tr key={row.feature} style={{ borderTop: `1px solid ${C.hairlineOnLight}` }}>
                      <th scope="row" className="py-3.5 pr-4 text-left font-normal">
                        <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                          <span className="text-[14px]" style={{ fontFamily: F.sans, color: C.ink }}>
                            {row.feature}
                          </span>
                          {planned && <PlannedTag />}
                        </span>
                      </th>
                      <td className="py-3.5 px-3 text-center">
                        <CompareCell value={row.free} showPlannedText={!planned} />
                      </td>
                      <td className="py-3.5 px-3 text-center">
                        <CompareCell value={row.pro} showPlannedText={!planned} />
                      </td>
                      <td className="py-3.5 px-3 text-center" style={{ backgroundColor: C.goldSoft }}>
                        <CompareCell value={row.max} showPlannedText={!planned} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <p className="text-[13px] mt-5 leading-relaxed" style={{ fontFamily: F.sans, color: C.inkMuted }}>
            Pro and Max aren&apos;t on sale yet. Checked rows can be explored today, on sample data, in the{" "}
            <Link href="/demo-dashboard-pro" className="underline underline-offset-4" style={{ color: C.ink, textDecorationColor: C.gold }}>
              sample Pro dashboard
            </Link>{" "}
            and the{" "}
            <Link href="/demo-dashboard-max" className="underline underline-offset-4" style={{ color: C.ink, textDecorationColor: C.gold }}>
              sample Max dashboard
            </Link>
            . Rows marked Planned are not built yet.
          </p>
        </section>

        <PlanHighlights />

        {/* Why the plans look like this */}
        <section
          aria-labelledby="thinking-title"
          className="w-full border-t border-b"
          style={{ borderColor: C.hairlineOnLight, background: `linear-gradient(180deg, ${C.ivory} 0%, ${C.white} 100%)` }}
        >
          <div className="w-full max-w-5xl mx-auto px-6 py-16">
            <SectionHeading id="thinking-title" eyebrow="Our thinking" title="Why we priced it this way" />

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {PRINCIPLES.map((principle, i) => (
                <div
                  key={principle.title}
                  className="rounded-sm p-6"
                  style={{ backgroundColor: C.white, border: `1px solid ${C.hairlineOnLight}`, boxShadow: "0 1px 2px rgba(26,26,26,0.03)" }}
                >
                  <span
                    aria-hidden="true"
                    className="block mb-3"
                    style={{ fontFamily: F.display, fontSize: "28px", fontWeight: 600, color: C.goldText, lineHeight: 1 }}
                  >
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <h3 className="text-base mb-3" style={{ fontFamily: F.display, fontWeight: 600, color: C.ink }}>
                    {principle.title}
                  </h3>
                  <p style={{ fontFamily: F.sans, fontSize: "14px", lineHeight: 1.75, color: C.inkMuted }}>{principle.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Billing questions */}
        <section aria-labelledby="billing-title" className="w-full max-w-2xl px-6 py-16">
          <SectionHeading id="billing-title" eyebrow="Before you choose" title="Billing questions, answered" />

          <div style={{ borderTop: `1px solid ${C.hairlineOnLight}` }}>
            {BILLING_FAQ.map((item, i) => (
              <FaqRow
                key={item.question}
                question={item.question}
                answer={item.answer}
                isOpen={openFaq === i}
                onToggle={() => setOpenFaq(openFaq === i ? null : i)}
              />
            ))}
          </div>

          <p className="text-[13px] mt-6 text-center" style={{ fontFamily: F.sans, color: C.inkMuted }}>
            More questions about the plans?{" "}
            <Link
              href="/faq"
              className="inline-flex min-h-[44px] items-center underline underline-offset-4 transition-colors duration-150"
              style={{ color: C.ink, textDecorationColor: C.gold }}
            >
              Read the full FAQ
            </Link>
          </p>
        </section>

        {/* Closing call to action */}
        <section
          aria-labelledby="closing-title"
          className="mk-focus-dark w-full"
          style={{
            background: [
              "radial-gradient(50% 80% at 50% 0%, rgba(212,175,55,0.14) 0%, rgba(212,175,55,0) 70%)",
              `linear-gradient(160deg, #242424 0%, ${C.navy} 100%)`,
            ].join(", "),
          }}
        >
          <div className="max-w-xl mx-auto px-6 py-16 flex flex-col items-center text-center">
            <h2 id="closing-title" className="text-2xl sm:text-3xl" style={{ fontFamily: F.display, fontWeight: 600, color: C.onDark, lineHeight: 1.3 }}>
              Start free, no card needed
            </h2>
            <p className="mt-4 text-sm leading-relaxed" style={{ fontFamily: F.sans, color: C.onDarkMuted }}>
              Free accounts work today; evaluations run on the sample demo during the prototype. Paid plans aren&apos;t on sale yet, and
              their terms will be published before anyone is charged.
            </p>
            <button type="button" onClick={scrollToPlans} className={closingCta.className} style={closingCta.style}>
              See the plans
            </button>
          </div>
        </section>
      </main>

      <Footer />
    </>
  );
}
