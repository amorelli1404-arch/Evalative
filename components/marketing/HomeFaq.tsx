"use client";

import { MARKETING_COLORS as C, MARKETING_FONT as F } from "./tokens";
import Reveal from "./Reveal";
import { Eyebrow, SectionTitle } from "./ui";

/**
 * components/marketing/HomeFaq.tsx
 *
 * The trust questions, answered plainly. Native <details> so it works
 * without JavaScript and with every screen reader.
 */
const QA = [
  {
    q: "Is this an appraisal?",
    a: "No. Evalative gives estimates to help you think a decision through. It is not an appraisal, it is not prepared by a licensed appraiser, and it is not financial, legal or tax advice.",
  },
  {
    q: "How accurate is it?",
    a: "We haven't published an accuracy test yet, so we won't quote a figure. The first test, comparing predictions with about 50 real sales, is next on the roadmap and will be shared openly.",
  },
  {
    q: "Does AI make up the numbers?",
    a: "No. Formulas compute every number. A language model only writes the card around them, and a validator checks that the numbers in the text match the formulas. If they don't, a plain template is used instead.",
  },
  {
    q: "Where will the data come from?",
    a: "Public US sources: FRED, Zillow Research, the Redfin Data Center, the Bureau of Labor Statistics and the Census Bureau. They are being connected now; until then the demo runs on sample data.",
  },
  {
    q: "What does “not enough data” mean?",
    a: "When there isn't enough local information to support an answer, the card says so instead of showing a number it can't stand behind.",
  },
  {
    q: "How does Evalative make money?",
    a: "From subscriptions only. No commissions, no referral fees from agents, lenders or contractors, and your details are never sold.",
  },
  {
    q: "When can I buy Pro or Max?",
    a: "Once live data and payments are in place. Join the waitlist and you'll hear when they open. Nothing is charged before then.",
  },
];

export default function HomeFaq() {
  return (
    <section id="faq" aria-labelledby="faq-title" className="w-full" style={{ backgroundColor: C.ivory }}>
      <div className="mx-auto grid w-full max-w-7xl gap-12 px-5 py-20 sm:px-8 sm:py-28 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20 lg:px-12">
        <Reveal>
          <Eyebrow>Questions</Eyebrow>
          <SectionTitle id="faq-title" className="mt-5">
            Straight answers.
          </SectionTitle>
          <p className="mt-5" style={{ fontFamily: F.sans, fontSize: "15px", color: C.inkMuted }}>
            More in the{" "}
            <a href="/faq" className="underline underline-offset-2" style={{ color: C.ink }}>
              full FAQ
            </a>
            .
          </p>
        </Reveal>
        <Reveal delayMs={80}>
          <div style={{ borderTop: `1px solid ${C.ink}` }}>
            {QA.map((item) => (
              <details key={item.q} className="mk-faq group" style={{ borderBottom: `1px solid ${C.hairlineOnLight}` }}>
                <summary className="mk-press flex min-h-[64px] cursor-pointer list-none items-center justify-between gap-6 py-4" style={{ fontFamily: F.sans, fontSize: "17px", fontWeight: 600, color: C.ink }}>
                  {item.q}
                  <span aria-hidden="true" className="mk-faq-icon relative h-4 w-4 shrink-0">
                    <span className="absolute left-0 top-1/2 h-px w-4 -translate-y-1/2" style={{ background: C.ink }} />
                    <span className="mk-faq-v absolute left-1/2 top-0 h-4 w-px -translate-x-1/2" style={{ background: C.ink }} />
                  </span>
                </summary>
                <p className="max-w-[640px] pb-6 pr-10" style={{ fontFamily: F.sans, fontSize: "15px", lineHeight: 1.7, color: C.inkMuted }}>
                  {item.a}
                </p>
              </details>
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
