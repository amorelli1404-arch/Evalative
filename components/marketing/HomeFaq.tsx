import Link from "next/link";
import { MARKETING_COLORS as C, MARKETING_FONT as F } from "./tokens";
import Reveal from "./Reveal";
import { Eyebrow, SectionTitle } from "./ui";

/**
 * components/marketing/HomeFaq.tsx
 *
 * The trust questions, answered plainly (design brief §2.13, fixes C14 to
 * C16). Native <details> so it works without JavaScript and with every
 * screen reader. Future features are worded as future: the validator,
 * the language model and the data sources are not live yet.
 */
const QA = [
  {
    q: "Is this an appraisal?",
    a: "No. Evalative gives estimates and scenario math, not an appraisal by a licensed appraiser, and not financial, legal or tax advice. Check big decisions with a licensed professional.",
  },
  {
    q: "How accurate is it?",
    a: "We haven't published an accuracy test yet, so we won't quote a figure. The first test compares predictions with about 50 real sales; we'll describe the method before we run it and publish the results whatever they show.",
  },
  {
    q: "Does AI make up the numbers?",
    a: "No. Formulas compute every number. In the live version a language model will only write the card around them, and a validator will check that every number in the text matches the formulas. Today's demo doesn't use a language model at all; it uses plain templates.",
  },
  {
    q: "Where does the data come from?",
    a: "The planned sources are public US data: FRED, Zillow Research, the Redfin Data Center, the Bureau of Labor Statistics and the Census Bureau. None is connected yet, so the demo runs on a fixed sample home.",
  },
  {
    q: "How does Evalative make money?",
    a: "From subscriptions, once paid plans open. We don't sell homes, loans or renovations, and we don't take commissions or referral fees.",
  },
  {
    q: "What does \u201cnot enough data\u201d mean?",
    a: "It's designed so that, when there isn't enough recent local data to support a number we'd stand behind, the card will say so instead of guessing. That check isn't built yet; today's demo runs on a fixed sample home.",
  },
  {
    q: "Can I pay for Pro or Max today?",
    a: "Not yet. Payments aren't live, so nothing is charged. You can explore the sample Pro and Max dashboards, and join the waitlist when it opens.",
  },
  {
    q: "When is Refinance coming?",
    a: "It's planned, and it is the last item on the roadmap. We'll list it under \u201cWorks today\u201d once you can actually use it.",
  },
];

export default function HomeFaq() {
  return (
    <section id="faq" aria-labelledby="faq-title" className="w-full" style={{ backgroundColor: C.white }}>
      <div className="mx-auto w-full max-w-[1200px] px-5 py-[72px] sm:px-8 md:py-24 lg:px-12 xl:py-32">
        <Reveal className="mx-auto max-w-[720px]">
          <Eyebrow>Questions</Eyebrow>
          <SectionTitle id="faq-title" className="mt-5">
            Straight answers.
          </SectionTitle>

          <div className="mt-10" style={{ borderTop: `1px solid ${C.ink}` }}>
            {QA.map((item) => (
              <details key={item.q} className="mk-faq group" style={{ borderBottom: `1px solid ${C.hairlineOnLight}` }}>
                <summary
                  className="flex min-h-[56px] cursor-pointer list-none items-center justify-between gap-6 py-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1A1A]"
                  style={{ fontFamily: F.sans, fontSize: "17px", fontWeight: 600, lineHeight: 1.4, color: C.ink }}
                >
                  {item.q}
                  <svg
                    aria-hidden="true"
                    width="16"
                    height="16"
                    viewBox="0 0 16 16"
                    className="shrink-0 group-open:rotate-180 motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-[cubic-bezier(0.23,1,0.32,1)]"
                  >
                    <path d="m3 6 5 5 5-5" fill="none" stroke={C.ink} strokeWidth="1.5" />
                  </svg>
                </summary>
                <p className="max-w-[65ch] pb-6 pr-10" style={{ fontFamily: F.sans, fontSize: "16px", lineHeight: 1.65, color: C.inkMuted }}>
                  {item.a}
                </p>
              </details>
            ))}
          </div>

          <Link
            href="/faq"
            className="link-sweep mt-8 inline-flex min-h-[44px] items-center text-[15px]"
            style={{ fontFamily: F.sans, fontWeight: 600, color: C.ink }}
          >
            More questions →
          </Link>
        </Reveal>
      </div>
    </section>
  );
}
