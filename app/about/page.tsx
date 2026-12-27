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
import { BOOK_DEMO, PLAN_LINE, PLAN_MAX_AGENTS, PLAN_NAME, SEE_SAMPLE } from "../../lib/plan";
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
 *   dark ground       what it is, what one does with it, how a price is built, how figures are treated
 *   Long Beach        how Evalative earns money
 *   dark ground       what it is not
 *   the farmhouse     the demo and the sample dashboard
 */

export const metadata: Metadata = pageMetadata({
  title: "About",
  description:
    "Evalative is a dashboard for real estate agencies. Price a listing from comparable sales and show your client every step. We earn from one plan, with no share of your commission.",
  path: "/about",
});

const USES: { title: string; body: string; href: string; link: string }[] = [
  { title: "Price a listing", body: "From comparable sales to a value range and three list prices.", href: dashboardHref("valuations"), link: "Open Valuations" },
  { title: "Present it to your client", body: "A listing presentation with your agency's name and logo and your contact details.", href: dashboardHref("presentation"), link: "Open a presentation" },
  { title: "Keep every listing moving", body: "Each listing has its stage, its next task and its days on market.", href: dashboardHref("listings"), link: "Open Listings" },
  { title: "Know your market", body: "Medians from the sales your agency imports, with their source and dates.", href: dashboardHref("market_records"), link: "Open Market" },
  { title: "Advise a rental buyer", body: "Cap rate, cash flow and scenarios, with a report for the investor.", href: dashboardHref("investor"), link: "Open an investor report" },
];

interface SampleFigure {
  k: string;
  v: string;
}

const STEPS: { title: string; body: string; figures?: readonly SampleFigure[] }[] = [
  { title: "Choose the sales", body: "Type in homes that sold nearby, or import them from a CSV file. You decide which ones count." },
  {
    title: "Adjust for the differences",
    body: "Say what each difference is worth, and why. The adjusted sales give you the value range.",
    figures: [
      { k: "Value range", v: SAMPLE_VALUATION.range },
      { k: "Sales used", v: String(SAMPLE_VALUATION.saleCount) },
    ],
  },
  {
    title: "Set the list prices",
    body: "Enter three prices and see what your client keeps at each one. Then approve the valuation and print the presentation.",
    figures: SAMPLE_PRICES.map(({ label, price }) => ({ k: label, v: price })),
  },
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
            <LineReveal text="A listing price you can defend, line by line" start="top bottom" />
          </h1>
          <p className="lede page-open__lede">Evalative is the dashboard where your agency prices listings, presents them and keeps them moving.</p>
        </div>
      </div>
    </EveningSection>
  );
}

function Uses() {
  return (
    <section aria-labelledby="uses-title" className="wrap about-questions">
      <h2 id="uses-title" className="title">
        <LineReveal text="What you do with it" start={IN_VIEW} />
      </h2>
      <StaggerRise as="ul" role="list">
        {USES.map(({ title, body, href, link }) => (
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
    <section aria-labelledby="steps-title" className="wrap about-steps">
      <div className="about-steps__text">
        <h2 id="steps-title" className="title">
          <LineReveal text="How a price is built" start={IN_VIEW} />
        </h2>
        <StaggerRise as="ol" role="list">
          {STEPS.map((step, i) => (
            <li key={step.title} data-rise="">
              <span aria-hidden="true" className="figure">
                {i + 1}
              </span>
              <div>
                <h3 className="title title--sm">{step.title}</h3>
                <p>{step.body}</p>
                {step.figures ? <SampleFigures figures={step.figures} /> : null}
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
            {PLAN_NAME} is {PLAN_LINE}. There is only this one plan, with everything included.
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
            <Link href={BOOK_DEMO.href} {...buttonProps("gold")}>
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
          <p data-rise="">Your client will ask where your price comes from. With Evalative you show them: the sales, each adjustment and the reason for it.</p>
          <div data-rise="">
            <p>Up to {PLAN_MAX_AGENTS} agents work from the same clients, listings and valuations, each with their own login.</p>
          </div>
        </StaggerRise>
        <Uses />
        <Steps />
        <FigureRules />
      </div>
      <HowWeEarn />
      <WhatItIsNot />
      <Invitation />
    </EveningPage>
  );
}
