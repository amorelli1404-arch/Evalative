import type { Metadata } from "next";
import Link from "next/link";
import Header from "../../components/marketing/Header";
import Footer from "../../components/marketing/Footer";
import PhotoCarousel, { type CarouselSlide } from "../../components/marketing/PhotoCarousel";
import Reveal from "../../components/marketing/Reveal";
import WordReveal from "../../components/marketing/WordReveal";
import { MARKETING_COLORS as C, MARKETING_FONT as F } from "../../components/marketing/tokens";
import { Eyebrow, StatusTag, buttonProps } from "../../components/marketing/ui";

/**
 * app/about/page.tsx
 *
 * What Evalative is, stated as facts about Evalative (never as criticism
 * of agents, lenders or contractors). Behaviour is scoped to the sample
 * demo and sample dashboards: all figures today are sample data. No
 * founding-member pricing or scarcity lines (not confirmed by the founder).
 */

export const metadata: Metadata = {
  title: "About",
  description:
    "Evalative is an early-stage, independent project: formula-built verdicts on renovating, selling, renting or buying a home. Working prototype on sample data.",
  alternates: { canonical: "/about" },
};

const SLIDES: CarouselSlide[] = [
  // Photo credit: Bailey Anselme (@pbanselme) on Unsplash
  { url: "https://images.unsplash.com/photo-1558036117-15d82a90b9b1?auto=format&fit=crop&w=1800&q=80", alt: "A family home at golden hour" },
  // Photo credit: SnapSaga (@catauggie) on Unsplash
  { url: "https://images.unsplash.com/photo-1714199523604-f4f01ae8e0ec?auto=format&fit=crop&w=1800&q=80", alt: "A tree-lined residential street" },
];

const QUESTIONS = [
  { question: "Should I renovate now or wait?", answer: "Compares what a project costs with how much value it adds when you sell." },
  { question: "Should I sell or rent it out?", answer: "Compares selling and investing the money with keeping the home and renting it out." },
  { question: "Should I buy or keep renting?", answer: "Adds up the full cost of each path over the time you plan to stay." },
];

const STEPS = [
  { title: "Pick a decision", body: "Choose what you're weighing and answer a few questions. Today every answer runs on the same fixed sample home." },
  { title: "Formulas run the math", body: "Mortgage payments, monthly cash flow, renovation returns and long-term comparisons, all from the same set of numbers." },
  { title: "You get a plain answer", body: "A short verdict, the main reason behind it, and the one thing to do next. The full numbers are there if you want them." },
];

const INDEPENDENCE = [
  "We don't sell homes, loans or renovations.",
  "We don't take commissions or referral fees.",
  "We plan to earn money from subscriptions once paid plans open. Nothing is charged today.",
];

function SectionHeading({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="mb-6" style={{ fontFamily: F.display, fontSize: "28px", fontWeight: 600, lineHeight: 1.2, color: C.ink }}>
      {children}
    </h2>
  );
}

export default function AboutPage() {
  const body = { fontFamily: F.sans, color: C.ink };
  const primary = buttonProps("ink");
  const secondary = buttonProps("outlineLight");

  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:bg-white focus:px-4 focus:py-2">
        Skip to content
      </a>
      <Header />
      <main id="main" className="flex w-full flex-col items-center" style={{ backgroundColor: C.white }}>
        <PhotoCarousel slides={SLIDES} minHeight="420px" overlayStrength="medium" priority>
          <div className="mx-auto flex max-w-2xl flex-col items-center px-6 py-24 text-center">
            <Reveal>
              <Eyebrow onDark className="mb-3">
                About Evalative
              </Eyebrow>
            </Reveal>
            <WordReveal
              as="h1"
              text="A straight answer on your biggest property decisions"
              className="mb-4 text-3xl leading-tight sm:text-4xl"
              style={{ fontFamily: F.display, fontWeight: 600, color: C.onDark }}
              baseDelayMs={100}
              staggerMs={55}
            />
            <Reveal delayMs={220}>
              <p className="text-base sm:text-lg" style={{ fontFamily: F.sans, color: C.onDark }}>
                Formulas run the numbers. We don&apos;t take commissions or referral fees.
              </p>
            </Reveal>
          </div>
        </PhotoCarousel>

        <section aria-label="Introduction" className="w-full max-w-3xl px-6 pb-12 pt-16">
          <Reveal>
            <p style={{ ...body, fontSize: "18px", lineHeight: 1.8 }}>
              Evalative is an early-stage, independent project. It gives a second opinion on renovating, selling, renting
              or buying a home. We don&apos;t sell homes, loans or renovations, and we don&apos;t take commissions or
              referral fees.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <StatusTag tone="sample" />
              <span style={{ fontFamily: F.sans, fontSize: "15px", lineHeight: 1.6, color: C.inkMuted }}>
                Evalative is a working prototype. All figures today are sample data on a fixed sample home.
              </span>
            </div>
          </Reveal>
        </section>

        <section className="w-full max-w-5xl px-6 pb-16">
          <Reveal>
            <SectionHeading>The questions it answers</SectionHeading>
          </Reveal>
          <div className="grid gap-4 md:grid-cols-3">
            {QUESTIONS.map((q, i) => (
              <Reveal key={q.question} delayMs={i * 110}>
                <div className="h-full p-6" style={{ border: `1px solid ${C.hairlineOnLight}`, borderRadius: 2, backgroundColor: C.white }}>
                  <h3 className="mb-2" style={{ fontFamily: F.display, fontSize: "19px", fontWeight: 600, lineHeight: 1.3, color: C.ink }}>
                    {q.question}
                  </h3>
                  <p style={{ ...body, fontSize: "15px", lineHeight: 1.65, color: C.inkMuted }}>{q.answer}</p>
                </div>
              </Reveal>
            ))}
          </div>
          <p className="mt-4" style={{ fontFamily: F.sans, fontSize: "15px", lineHeight: 1.6, color: C.inkMuted }}>
            Refinance is planned. It&apos;s the last item on the roadmap.
          </p>
        </section>

        <section className="w-full max-w-5xl px-6 pb-16">
          <Reveal>
            <SectionHeading>How the sample demo works</SectionHeading>
          </Reveal>
          <ol className="grid gap-8 md:grid-cols-3">
            {STEPS.map((step, i) => (
              <Reveal as="li" key={step.title} delayMs={i * 130} className="flex flex-col">
                <span
                  aria-hidden="true"
                  className="mb-4 flex h-9 w-9 items-center justify-center rounded-full text-sm"
                  style={{ backgroundColor: C.goldSoft, color: C.ink, fontFamily: F.mono }}
                >
                  {i + 1}
                </span>
                <h3 className="mb-2" style={{ fontFamily: F.display, fontSize: "19px", fontWeight: 600, lineHeight: 1.3, color: C.ink }}>
                  {step.title}
                </h3>
                <p style={{ ...body, fontSize: "15px", lineHeight: 1.65, color: C.inkMuted }}>{step.body}</p>
              </Reveal>
            ))}
          </ol>
        </section>

        <section className="w-full max-w-3xl px-6 pb-16">
          <Reveal>
            <SectionHeading>Independence</SectionHeading>
          </Reveal>
          <ul className="mb-6 flex flex-col gap-3">
            {INDEPENDENCE.map((line, i) => (
              <Reveal as="li" key={line} delayMs={i * 100} className="flex gap-3">
                <span aria-hidden="true" className="mt-[11px] h-px w-4 shrink-0" style={{ backgroundColor: C.gold }} />
                <span style={{ ...body, fontSize: "16px", lineHeight: 1.7 }}>{line}</span>
              </Reveal>
            ))}
          </ul>
          <Reveal delayMs={320}>
            <p style={{ ...body, fontSize: "16px", lineHeight: 1.75 }}>
              In the sample dashboards, each result shows its working, so you can see which numbers led to it. Change an
              assumption there and the figures update straight away.
            </p>
          </Reveal>
        </section>

        <section className="w-full max-w-3xl px-6 pb-16">
          <Reveal>
            <div className="p-6" style={{ backgroundColor: C.ivory, borderRadius: 2 }}>
              <h2 className="mb-3" style={{ fontFamily: F.display, fontSize: "22px", fontWeight: 600, lineHeight: 1.25, color: C.ink }}>
                What the numbers are, and aren&apos;t
              </h2>
              <p style={{ ...body, fontSize: "15px", lineHeight: 1.75 }}>
                All figures today are sample data on a fixed sample home, not estimates for your property. Once live data is
                connected, results will be estimates to help you decide. They are not an appraisal, a loan offer, or
                financial advice. Before you commit to something big, check the numbers with a contractor, lender, or local
                agent.
              </p>
            </div>
          </Reveal>
        </section>

        <section className="w-full max-w-3xl px-6 pb-20">
          <Reveal>
            <div className="p-6" style={{ backgroundColor: C.white, border: `1px solid ${C.hairlineOnLight}`, borderRadius: 2 }}>
              <h2 className="mb-3" style={{ fontFamily: F.display, fontSize: "22px", fontWeight: 600, lineHeight: 1.25, color: C.ink }}>
                Try it today
              </h2>
              <p className="mb-5" style={{ ...body, fontSize: "16px", lineHeight: 1.75 }}>
                Paid plans aren&apos;t on sale yet, and nothing is charged. Pricing terms will be published before anyone is
                charged. In the meantime you can explore the sample Pro and Max dashboards.
              </p>
              <div className="flex flex-wrap gap-3">
                <Link href="/demo-dashboard-pro" className={primary.className} style={primary.style}>
                  Explore the sample dashboards
                </Link>
                <Link href="/pricing" className={secondary.className} style={secondary.style}>
                  See plans
                </Link>
              </div>
            </div>
          </Reveal>
        </section>
      </main>
      <Footer />
    </>
  );
}
