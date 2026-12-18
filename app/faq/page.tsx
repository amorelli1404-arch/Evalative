"use client";

import { useState } from "react";
import Header from "../../components/marketing/Header";
import Footer from "../../components/marketing/Footer";
import { COLORS, FONT_FAMILY } from "../../lib/design-tokens";

interface FaqItem {
  question: string;
  answer: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    question: "How is this different from an official appraisal?",
    answer:
      "It isn't one, and we don't pretend it is. This is an automated estimate, calculated by formulas from public market data, not a licensed appraiser's on-site inspection. During the prototype, figures shown are sample data. It's meant to help you decide whether a decision is worth pursuing — not to satisfy a lender's or court's appraisal requirement.",
  },
  {
    question: "How often does my property refresh?",
    answer:
      "The plan is a monthly refresh for Pro and Max, with updated prices, rents and mortgage rates, so a verdict follows the market. That needs live data, which is being connected now. Today the demo runs on sample data.",
  },
  {
    question: "Can I track multiple homes?",
    answer:
      "That is the plan: Pro for one property, Max for several with a side-by-side view. It is not built yet.",
  },
  {
    question: "Where does your data come from?",
    answer:
      "The planned sources are public US datasets: FRED for mortgage rates, Zillow Research and the Redfin Data Center for prices and rents, BLS for construction costs and the U.S. Census Bureau for housing data. They are being connected now. Your address is used to locate the home, never to set a price. Until then, every figure on the site is sample data.",
  },
  {
    question: "Do you sell my address or contact info to agents or lenders?",
    answer:
      "No. We don't take referral fees, we don't sell leads, and we're not a brokerage or lender. Our only source of revenue is subscriptions, which is exactly why the verdict isn't shaped by what happens next.",
  },
  {
    question: "What's included in Free vs. Pro vs. Max?",
    answer:
      "Free: three evaluations, no credit card. Pro ($9.99/month, planned): financial and ROI modeling, comparative market analysis, a what-if scenario builder, report export and neighborhood analytics. Max ($19.99/month, planned): everything in Pro plus dynamic renovation ROI with material and labor costs, a capital decision engine with confidence scoring, and micro-market sensitivity and rate tracking. Paid plans are not on sale yet.",
  },
  {
    question: "Can I cancel anytime?",
    answer:
      "Paid plans are not on sale yet, so there is nothing to cancel today. Cancellation terms will be published here before anyone is charged.",
  },
  {
    question: "Is there a refund if I don't like it?",
    answer:
      "Refund terms will be published before paid plans go on sale. Nothing is charged today.",
  },
];

function AccordionRow({ item, isOpen, onToggle }: { item: FaqItem; isOpen: boolean; onToggle: () => void }) {
  return (
    <div style={{ borderBottom: `1px solid ${COLORS.hairline}` }}>
      <button
        onClick={onToggle}
        aria-expanded={isOpen}
        className="w-full flex items-center justify-between gap-4 py-5 text-left transition-colors duration-150"
      >
        <span style={{ fontFamily: FONT_FAMILY.display, fontSize: "17px", fontWeight: 600, color: COLORS.ink }}>
          {item.question}
        </span>
        <span
          className="shrink-0 w-6 h-6 flex items-center justify-center transition-transform duration-200"
          style={{ color: COLORS.inkMuted, transform: isOpen ? "rotate(45deg)" : "rotate(0deg)" }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d="M12 5v14M5 12h14" />
          </svg>
        </span>
      </button>
      <div
        className="overflow-hidden transition-all duration-300 ease-in-out"
        style={{ maxHeight: isOpen ? "320px" : "0px", opacity: isOpen ? 1 : 0 }}
      >
        <p className="pb-5 text-sm leading-relaxed pr-8" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
          {item.answer}
        </p>
      </div>
    </div>
  );
}

export default function FaqPage() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <main style={{ backgroundColor: COLORS.paper, minHeight: "100vh" }} className="flex flex-col items-center">
      <Header />

      <div className="w-full" style={{ backgroundColor: COLORS.ink, paddingTop: "88px" }}>
        <div className="max-w-2xl mx-auto px-6 py-16 text-center">
          <span className="text-xs uppercase tracking-wide mb-3 block" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.gold }}>
            Support
          </span>
          <h1 className="text-3xl sm:text-4xl leading-tight" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 600, color: "#FFFFFF" }}>
            Frequently asked questions
          </h1>
        </div>
      </div>

      <section className="w-full max-w-2xl px-6 py-16">
        {FAQ_ITEMS.map((item, i) => (
          <AccordionRow
            key={item.question}
            item={item}
            isOpen={openIndex === i}
            onToggle={() => setOpenIndex(openIndex === i ? null : i)}
          />
        ))}
      </section>

      <Footer />
    </main>
  );
}
