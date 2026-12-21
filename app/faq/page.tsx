import type { Metadata } from "next";
import Link from "next/link";
import Header from "../../components/marketing/Header";
import Footer from "../../components/marketing/Footer";
import { MARKETING_COLORS as C, MARKETING_FONT as F } from "../../components/marketing/tokens";
import { Eyebrow, Lede, SectionTitle, buttonProps } from "../../components/marketing/ui";

/**
 * app/faq/page.tsx
 *
 * The long-form FAQ. Answers must agree with the homepage FAQ
 * (components/marketing/HomeFaq.tsx): anything not built yet is written as
 * planned, nothing promises refund or cancellation terms, and nothing is
 * charged today. Native <details> so collapsed answers are hidden from
 * assistive tech and the page works without JavaScript.
 */

export const metadata: Metadata = {
  title: "FAQ",
  description: "Straight answers about Evalative: what works today, what is planned, where the data will come from and how Evalative will make money.",
  alternates: { canonical: "/faq" },
};

interface FaqItem {
  question: string;
  answer: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    question: "Is this an appraisal?",
    answer:
      "No. Evalative gives estimates and scenario math, not an appraisal by a licensed appraiser, and not financial, legal or tax advice. It is meant to help you judge whether a move is worth pursuing, not to meet a lender's or court's appraisal requirement. Check big decisions with a licensed professional.",
  },
  {
    question: "How accurate is it?",
    answer:
      "We haven't published an accuracy test yet, so we won't quote a figure. The first test compares predictions with about 50 real sales; we'll describe the method before we run it and publish the results whatever they show.",
  },
  {
    question: "Does AI make up the numbers?",
    answer:
      "No. Formulas compute every number. In the live version a language model will only write the card around them, and a validator will check that every number in the text matches the formulas. Today's demo doesn't use a language model at all; it uses plain templates.",
  },
  {
    question: "Where does the data come from?",
    answer:
      "The planned sources are public US data: FRED for mortgage rates, Zillow Research and the Redfin Data Center for prices and rents, the Bureau of Labor Statistics for construction costs and the Census Bureau for housing data. None is connected yet, so the demo runs on a fixed sample home and every figure on the site is sample data.",
  },
  {
    question: "What will you do with my address?",
    answer:
      "Today the demo doesn't look up addresses: every result uses the same sample home. In the live version, your address will be used to place the home on a map and pick the local market data. The numbers will still come from the formulas.",
  },
  {
    question: "How does Evalative make money?",
    answer:
      "From subscriptions, once paid plans open. No commissions or referral fees. We don't sell homes, loans or renovations, so nothing we earn depends on what you decide.",
  },
  {
    question: "What does \u201cnot enough data\u201d mean?",
    answer:
      "It's part of the planned live version. When there isn't enough recent local data to support a number we'd stand behind, the card will say so instead of guessing. The demo runs on a fixed sample home, so it always has a number.",
  },
  {
    question: "Will my property refresh over time?",
    answer:
      "Monthly refreshes are planned for Pro and Max, with updated prices, rents and mortgage rates, so a verdict can follow the market. They need live data, which isn't connected yet. Today the demo runs on sample data.",
  },
  {
    question: "Can I track more than one home?",
    answer:
      "That's planned: Pro for one property, Max for several, with a side-by-side view. It isn't built yet. The sample dashboards show one sample home.",
  },
  {
    question: "Can I export a report?",
    answer:
      "A PDF report export is planned for Pro and Max. It isn't built yet. Today you can print the overview of a sample dashboard from your browser.",
  },
  {
    question: "What is the decision journal?",
    answer:
      "A planned feature that will keep a dated record of each verdict and what changed since the last one. It isn't built yet.",
  },
  {
    question: "What will Free, Pro and Max include?",
    answer:
      "Free: sign up with no credit card; during the prototype, evaluations use sample data, and a limit of three evaluations is planned. Pro ($9.99/month, planned): financial and ROI modeling, comparative market analysis, a what-if scenario builder and neighborhood analytics, with PDF export planned. Max ($19.99/month, planned): everything in Pro plus a capital decision engine with confidence scoring, with cost-adjusted renovation returns, rate tracking and Nearby Match planned. Paid plans aren't on sale yet.",
  },
  {
    question: "Can I pay for Pro or Max today?",
    answer:
      "Not yet. Payments aren't live, so nothing is charged. You can explore the sample Pro and Max dashboards in the meantime.",
  },
  {
    question: "What about cancellation and refunds?",
    answer:
      "Paid plans aren't on sale yet, so nothing is charged and there is nothing to cancel. Pricing, renewal, cancellation and refund terms will be published before anyone is charged.",
  },
  {
    question: "When is Refinance coming?",
    answer: "It's planned, and it's last in our build order. We'll list it under \u201cWorks today\u201d once you can actually use it.",
  },
];

export default function FaqPage() {
  const primary = buttonProps("ink");
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:bg-white focus:px-4 focus:py-2">
        Skip to content
      </a>
      <Header />
      <main id="main" className="w-full" style={{ backgroundColor: C.white }}>
        <div className="w-full" style={{ backgroundColor: C.ivory }}>
          <div className="mx-auto w-full max-w-[720px] px-5 py-16 sm:px-8 md:py-20">
            <Eyebrow>Questions</Eyebrow>
            <SectionTitle as="h1" className="mt-5">
              Frequently asked questions
            </SectionTitle>
            <Lede className="mt-5 max-w-[60ch]">
              Evalative is a working prototype. Every figure on the site is sample data on a fixed sample home, and anything
              not built yet is marked as planned.
            </Lede>
          </div>
        </div>

        <section aria-label="Answers" className="mx-auto w-full max-w-[720px] px-5 py-14 sm:px-8 md:py-20">
          <div style={{ borderTop: `1px solid ${C.ink}` }}>
            {FAQ_ITEMS.map((item) => (
              <details key={item.question} className="mk-faq group" style={{ borderBottom: `1px solid ${C.hairlineOnLight}` }}>
                <summary
                  className="flex min-h-[56px] cursor-pointer list-none items-center justify-between gap-6 py-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1A1A]"
                  style={{ fontFamily: F.sans, fontSize: "17px", fontWeight: 600, lineHeight: 1.4, color: C.ink }}
                >
                  {item.question}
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
                  {item.answer}
                </p>
              </details>
            ))}
          </div>

          <div className="mt-12 flex flex-wrap items-center gap-4">
            <Link href="/#demo" className={primary.className} style={primary.style}>
              Try the sample demo
            </Link>
            <Link
              href="/demo-dashboard-pro"
              className="link-sweep inline-flex min-h-[44px] items-center text-[15px]"
              style={{ fontFamily: F.sans, fontWeight: 600, color: C.ink }}
            >
              Explore the sample dashboards
            </Link>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
