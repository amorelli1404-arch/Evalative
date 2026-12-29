import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { PHOTOS } from "../../components/marketing/chapters/photos";
import DashboardLink from "../../components/marketing/DashboardLink";
import { dashboardHref } from "../../components/marketing/dashboard/links";
import DuskPhoto from "../../components/marketing/independence/DuskPhoto";
import LineReveal from "../../components/marketing/motion/LineReveal";
import StaggerRise from "../../components/marketing/motion/StaggerRise";
import EveningPage, { EveningSection } from "../../components/marketing/page/EveningPage";
import FigureRules from "../../components/marketing/page/about/FigureRules";
import Seen from "../../components/marketing/page/about/Seen";
import { StatusTag, buttonProps } from "../../components/marketing/ui";
import { SAMPLE_PRICES, SAMPLE_VALUATION } from "../../lib/marketingValuation";
import { HELP_STEPS } from "../../lib/helpGuide";
import { BOOK_DEMO, PLAN_CUSTOM_LINE, PLAN_LINE, PLAN_NAME, SEE_SAMPLE } from "../../lib/plan";
import { pageMetadata } from "../../lib/site";
import "../../components/marketing/independence.css"; // .dusk, the photo behind the statement of how we earn
import "../../components/marketing/page/about.css";

/**
 * app/about/page.tsx
 *
 * What Evalative is, for agents and brokers, stated as facts about Evalative
 * (never as criticism of anybody else), and only what the dashboard does
 * today. Every figure is the sample valuation's and marked as such. Nothing
 * about people, history or numbers of customers.
 *
 *   a house at dusk   the promise
 *   dark ground       what it is, the parts of the dashboard, how it works from client to listing, the words of the trade, how figures are treated
 *   Long Beach        how Evalative earns money
 *   dark ground       what it is not
 *   the farmhouse     the demo and the sample dashboard
 */

export const metadata: Metadata = pageMetadata({
  title: "About",
  description:
    "Evalative is software for real estate agencies. See what is in the dashboard, how a price is worked out from comparable sales, what the words mean and how we earn money.",
  path: "/about",
});

/** The parts of the dashboard, called and ordered as in its own menu (lib/workspaceNav.ts). */
const PARTS: { title: string; body: string; href: string; link: string }[] = [
  { title: "Dashboard", body: "The first page you open: what is due today, your latest valuations and the figures of your market.", href: dashboardHref(), link: "Open Dashboard" },
  { title: "Valuations", body: "From homes that sold nearby to a value range and three list prices, with what your client keeps at each one.", href: dashboardHref("valuations"), link: "Open Valuations" },
  { title: "Opportunities", body: "What you could act on next: a listing that has been on the market too long, a lead without a valuation, sales near a past client.", href: dashboardHref("opportunities"), link: "Open Opportunities" },
  { title: "Market", body: "The median price, the price per square foot and the days on market in your area, from the sales your agency imports.", href: dashboardHref("market_records"), link: "Open Market" },
  { title: "Pipeline", body: "Every lead, client, listing and task, from the first call to closing. A lead from your website that nobody answers in time goes to the next agent.", href: dashboardHref("listings"), link: "Open Pipeline" },
  { title: "Reports", body: "What you hand your client: a listing presentation, a market report, an investor report and more, with your agency's name and logo. Print them, save them as a PDF or send the presentation as a private link.", href: dashboardHref("presentation"), link: "Open Reports" },
  { title: "Deal Analyzer", body: "For a client who buys to rent out: the cap rate, the cash flow and what changes with the price, the rent or the mortgage rate.", href: dashboardHref("overview"), link: "Open Deal Analyzer" },
];

interface SampleFigure {
  k: string;
  v: string;
}

/** What the sample valuation gives, under the step it is worked out in. */
const SAMPLE_FIGURES: readonly SampleFigure[] = [{ k: "Value range", v: SAMPLE_VALUATION.range }, ...SAMPLE_PRICES.map(({ label, price }) => ({ k: label, v: price }))];

/** The words of the trade that stand on these pages and in the dashboard, for a reader who is new to them. */
const WORDS: readonly { term: string; meaning: string }[] = [
  { term: "Comparable sale", meaning: "A home like your client's that sold nearby, not long ago. These sales are the evidence behind a price." },
  { term: "Adjustment", meaning: "An amount added to a sale or taken off it, because that home differs from your client's. An extra bathroom, for example." },
  { term: "Value range", meaning: "From the lowest to the highest of the sales after the adjustments. It is an estimate of what the home is worth." },
  { term: "List price", meaning: "The price a home is offered at. You compare three of them and recommend one." },
  { term: "Seller net sheet", meaning: "What your client keeps from the sale, after the costs you enter." },
  { term: "Days on market", meaning: "How long a home has been for sale. When it is longer than is typical nearby, it is time to review the price." },
  { term: "Median", meaning: "The middle one: half of the sales are above it and half below." },
  { term: "MLS", meaning: "The multiple listing service, where agents share their homes for sale. You export sales from it as a file and bring them to Evalative." },
];

/** A heading appears together with the text under it, which is there from the start. */
const IN_VIEW = "top 92%";

function SampleFigures({ figures }: { figures: readonly SampleFigure[] }) {
  return (
    <div className="about-numbers">
      <dl>
        {figures.map(({ k, v }) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <StatusTag tone="sample" onDark />
    </div>
  );
}

function Opener() {
  return (
    <EveningSection hour="dusk" photo="facade" labelledBy="page-title" className="about-open">
      <div className="page-open">
        <div className="page-open__in">
          <h1 id="page-title" tabIndex={-1} data-page-title="" className="title">
            <LineReveal text="Software that helps your agency price and win listings" start="top bottom" />
          </h1>
          <p className="lede page-open__lede">It shows where a price comes from, sale by sale, so your client can follow it.</p>
        </div>
      </div>
    </EveningSection>
  );
}

function Parts() {
  return (
    <section aria-labelledby="parts-title" className="wrap about-questions">
      <h2 id="parts-title" className="title">
        <LineReveal text="What is in the dashboard" start={IN_VIEW} />
      </h2>
      <StaggerRise as="ul" role="list">
        {PARTS.map(({ title, body, href, link }) => (
          <li key={title} data-rise="">
            <h3>{title}</h3>
            <p>{body}</p>
            <DashboardLink href={href} className="text-link">
              <span>
                {link}
                <span className="sr-only"> in the sample dashboard</span>
              </span>
            </DashboardLink>
          </li>
        ))}
      </StaggerRise>
    </section>
  );
}

function Steps() {
  return (
    <section id="how-it-works" aria-labelledby="steps-title" className="wrap about-steps">
      <div className="about-steps__text">
        <h2 id="steps-title" className="title">
          <LineReveal text="How it works" start={IN_VIEW} />
        </h2>
        <StaggerRise as="ol" role="list">
          {/* The dashboard's own Help page shows the same way. */}
          {HELP_STEPS.map((step, i) => (
            <li key={step.title} data-rise="">
              <span aria-hidden="true" className="figure">
                {i + 1}
              </span>
              <div>
                <h3 className="title title--sm">{step.title}</h3>
                <p>{step.detail}</p>
                {step.opens === "valuations" ? <SampleFigures figures={SAMPLE_FIGURES} /> : null}
              </div>
            </li>
          ))}
        </StaggerRise>
      </div>
      <Seen share={0.2} className="about-steps__photo">
        <figure>
          <div>
            <Image src={PHOTOS.kitchen.mobile.src} alt="" fill quality={70} sizes="(min-width: 1024px) 42vw, 92vw" />
          </div>
          <figcaption>Illustrative photo, not the sample property</figcaption>
        </figure>
      </Seen>
    </section>
  );
}

function Words() {
  return (
    <section aria-labelledby="words-title" className="wrap about-words">
      <h2 id="words-title" className="title">
        <LineReveal text="Words you will see" start={IN_VIEW} />
      </h2>
      <dl>
        {WORDS.map(({ term, meaning }) => (
          <div key={term}>
            <dt>{term}</dt>
            <dd>{meaning}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function HowWeEarn() {
  return (
    <section aria-labelledby="earn-title" data-hour="deep" data-theme="ink" className="chapter mk-focus-dark about-stand">
      <DuskPhoto />
      <div className="wrap">
        <h2 id="earn-title" className="title">
          <LineReveal text="We earn from the plan, and nothing else." start={IN_VIEW} />{" "}
          <LineReveal text="No share of your commission. No referral fees." start={IN_VIEW} className="about-stand__second" />
        </h2>
        <StaggerRise className="about-stand__facts">
          <p data-rise="">
            {PLAN_NAME} is {PLAN_LINE}. {PLAN_CUSTOM_LINE}. Everything is included either way.
          </p>
          <p data-rise="">We don&apos;t sell homes, loans or renovations. Nothing we earn depends on the price you recommend.</p>
        </StaggerRise>
      </div>
    </section>
  );
}

function WhatItIsNot() {
  return (
    <div data-hour="late" data-theme="ink" className="chapter mk-focus-dark about-ground">
      <section aria-labelledby="not-title" className="wrap">
        <div className="about-means">
          <h2 id="not-title" className="title title--sm">
            What Evalative isn&apos;t
          </h2>
          <p>
            Evalative isn&apos;t an appraiser, a broker or an MLS, and it isn&apos;t connected to one. A valuation is a comparative market analysis that you
            prepare from the sales you choose. It is an estimate, and a lender or a court won&apos;t accept it as an appraisal.
          </p>
        </div>
      </section>
    </div>
  );
}

function Invitation() {
  return (
    <EveningSection hour="late" photo="farmhouse" labelledBy="try-title" className="about-end">
      <div className="wrap about-end__in">
        <h2 id="try-title" className="title">
          <LineReveal text="See it for yourself" start={IN_VIEW} />
        </h2>
        <div>
          <p className="lede">Tell us about your agency and we reply by email. Or open the sample dashboard now, without an account.</p>
          <div className="about-end__ways">
            <Link href={BOOK_DEMO.href} {...buttonProps("main")}>
              <span>{BOOK_DEMO.label}</span>
            </Link>
            <DashboardLink href={SEE_SAMPLE.href} className="text-link">
              {SEE_SAMPLE.label}
            </DashboardLink>
          </div>
        </div>
      </div>
    </EveningSection>
  );
}

export default function AboutPage() {
  return (
    <EveningPage hour="dusk">
      <Opener />
      <div data-hour="late" data-theme="ink" className="chapter mk-focus-dark about-ground">
        <StaggerRise className="wrap about-lead">
          <p data-rise="">Owners who want to sell ask their agent two things: what is my home worth, and why? Evalative helps your agents answer both, with figures the owner can check.</p>
          <div data-rise="">
            <p>It is made only for real estate agencies, in the United States.</p>
            <p>All your agents work from the same clients, listings and valuations, each with their own login.</p>
          </div>
        </StaggerRise>
        <Parts />
        <Steps />
        <Words />
        <FigureRules />
      </div>
      <HowWeEarn />
      <WhatItIsNot />
      <Invitation />
    </EveningPage>
  );
}
