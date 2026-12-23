import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import DashboardLink from "@/components/marketing/DashboardLink";
import { DEFAULT_ASSUMPTIONS } from "../../lib/premiumTypes";
import { PHOTOS } from "../../components/marketing/chapters/photos";
import DuskPhoto from "../../components/marketing/independence/DuskPhoto";
import LineReveal from "../../components/marketing/motion/LineReveal";
import StaggerRise from "../../components/marketing/motion/StaggerRise";
import EveningPage, { EveningSection } from "../../components/marketing/page/EveningPage";
import Seen from "../../components/marketing/page/about/Seen";
import { COMING_NEXT, ROADMAP_UPDATED, WORKS_TODAY } from "../../components/marketing/roadmapData";
import { StatusTag, buttonProps } from "../../components/marketing/ui";
import "../../components/marketing/independence.css"; // .dusk, the photo behind the independence statement
import "../../components/marketing/page/about.css";

/**
 * app/about/page.tsx
 *
 * What Evalative is, stated as facts about Evalative (never as criticism
 * of agents, lenders or contractors). Behaviour is scoped to the sample
 * demo and sample dashboards: figures today are samples or the visitor's own. No
 * founding-member pricing or scarcity lines, and nothing about people
 * (not confirmed by the founder).
 *
 *   a house at dusk   the promise
 *   dark ground       what it is, the questions it answers, how the demo works
 *   Long Beach        independence
 *   dark ground       what works today and what does not, what the numbers are
 *   the farmhouse     the way into the sample dashboards
 *
 * What works and what comes next is read from roadmapData.ts, never typed here.
 */

export const metadata: Metadata = {
  title: "About",
  description:
    "Evalative is an independent second opinion on renovating, selling, renting or buying a home. See what you can use today and what is planned.",
  alternates: { canonical: "/about" },
};

const QUESTIONS: { question: string; answer: string; href: string; link: string }[] = [
  { question: "Should I renovate now or wait?", answer: "Compares what a project costs with how much of it comes back when you sell.", href: "/?decision=renovation_evaluation#demo", link: "Try the sample" },
  { question: "Should I sell or rent it out?", answer: "Compares selling and investing the money with keeping the home and renting it out.", href: "/?decision=sell_vs_rent#demo", link: "Try the sample" },
  { question: "Should I buy or keep renting?", answer: "Adds up the main costs of each choice over the years you plan to stay.", href: "/?decision=rent_vs_buy#demo", link: "Try the sample" },
  { question: "Should I refinance or keep my rate?", answer: "Compares your loan with a new one, fees included. Only in the sample Max dashboard for now.", href: "/demo-dashboard-max?view=capital_decision", link: "Try it in Max" },
];

const STEPS = [
  { title: "Pick a decision", body: "Choose what you're thinking about and answer one or two questions. The demo always uses the same sample home." },
  { title: "Formulas do the math", body: "Loan payments, monthly costs, the rise in home prices and what a renovation brings back, all worked out from fixed sample figures." },
  { title: "You get a plain answer", body: "A short verdict, the main reason behind it, and the one thing to do next. The full numbers are there if you want them." },
];

/** A heading appears together with the text under it, which is there from the start. */
const IN_VIEW = "top 92%";

const usd = (n: number) => `$${n.toLocaleString("en-US")}`;
const { homeValue, monthlyRent, interestRatePercent } = DEFAULT_ASSUMPTIONS;
/** The sample home's numbers, shown with the second step. */
const NUMBERS = [
  { k: "Home value", v: usd(homeValue) },
  { k: "Rent a month", v: usd(monthlyRent) },
  { k: "Mortgage rate", v: `${interestRatePercent}%` },
];

const STATUS = [
  { id: "today", title: "Works today", items: WORKS_TODAY },
  { id: "next", title: "Not yet", items: COMING_NEXT },
];

export default function AboutPage() {
  const dashboards = buttonProps("gold");
  return (
    <EveningPage hour="dusk">
      <EveningSection hour="dusk" photo="facade" labelledBy="page-title" className="about-open">
        <div className="page-open">
          <div className="page-open__in">
            <h1 id="page-title" tabIndex={-1} data-page-title="" className="title">
              <LineReveal text="A straight answer on your biggest property decisions" start="top bottom" />
            </h1>
            <p className="lede page-open__lede">Renovate, sell, rent or buy? We help you compare, and we take no commissions or referral fees.</p>
          </div>
        </div>
      </EveningSection>

      <div data-hour="late" data-theme="ink" className="chapter mk-focus-dark about-ground">
        <StaggerRise className="wrap about-lead">
          <p data-rise="">
            Evalative is a new, independent service. It gives you a second opinion on renovating, selling, renting or buying a home.
          </p>
          <div data-rise="">
            <StatusTag tone="sample" onDark />
            <p>Evalative is a working prototype. Today it runs on sample data or on numbers you type in. It doesn&apos;t look up real homes yet.</p>
          </div>
        </StaggerRise>

        <section aria-labelledby="questions-title" className="wrap about-questions">
          <h2 id="questions-title" className="title">
            <LineReveal text="The questions it answers" start={IN_VIEW} />
          </h2>
          <StaggerRise as="ul" role="list">
            {QUESTIONS.map(({ question, answer, href, link }) => {
              const To = href.startsWith("/demo-dashboard") ? DashboardLink : Link;
              return (
                <li key={question} data-rise="">
                  <h3>{question}</h3>
                  <p>{answer}</p>
                  <To href={href} className="text-link">
                    <span>
                      {link}
                      <span className="sr-only">: {question}</span>
                    </span>
                  </To>
                </li>
              );
            })}
          </StaggerRise>
        </section>

        <section aria-labelledby="steps-title" className="wrap about-steps">
          <div className="about-steps__text">
            <h2 id="steps-title" className="title">
              <LineReveal text="How the quick demo works" start={IN_VIEW} />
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
                    {i === 1 ? (
                      <div className="about-numbers">
                        <dl>
                          {NUMBERS.map((n) => (
                            <div key={n.k}>
                              <dt>{n.k}</dt>
                              <dd>{n.v}</dd>
                            </div>
                          ))}
                        </dl>
                        <StatusTag tone="sample" onDark />
                      </div>
                    ) : null}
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
              <figcaption>Illustrative photo, not the sample home</figcaption>
            </figure>
          </Seen>
        </section>
      </div>

      <section aria-labelledby="independence-title" data-hour="deep" data-theme="ink" className="chapter mk-focus-dark about-stand">
        <DuskPhoto />
        <div className="wrap">
          <h2 id="independence-title" className="title">
            <LineReveal text="We don't sell homes, loans or renovations." start={IN_VIEW} />{" "}
            <LineReveal text="We don't take commissions or referral fees." start={IN_VIEW} className="about-stand__second" />
          </h2>
          <StaggerRise className="about-stand__facts">
            <p data-rise="">We plan to earn money from subscriptions, once Pro and Max open. Nothing we earn will depend on what you decide.</p>
            <p data-rise="">
              You can check our math. In the sample dashboards, each result shows the numbers behind it. Change one, and the result updates right
              away.
            </p>
          </StaggerRise>
        </div>
      </section>

      <div data-hour="late" data-theme="ink" className="chapter mk-focus-dark about-ground">
        <section aria-labelledby="status-title" className="wrap about-status">
          <div className="about-status__head">
            <h2 id="status-title" className="title">
              <LineReveal text="What works today, and what's next" start={IN_VIEW} />
            </h2>
            <p>Updated {ROADMAP_UPDATED}</p>
          </div>
          <div className="about-status__columns">
            {STATUS.map((column) => (
              <StaggerRise key={column.id} as="section" aria-labelledby={`status-${column.id}`} data-status={column.id}>
                <h3 id={`status-${column.id}`} className="title title--sm">
                  {column.title}
                </h3>
                <ul role="list">
                  {column.items.map((item) => (
                    <li key={item.title} data-rise="">
                      <strong>{item.title}</strong>
                      <span>{item.body}</span>
                    </li>
                  ))}
                </ul>
              </StaggerRise>
            ))}
          </div>
        </section>
        <section aria-labelledby="numbers-title" className="wrap">
          <div className="about-means">
            <h2 id="numbers-title" className="title title--sm">
              What the numbers are, and aren&apos;t
            </h2>
            <p>
              Today&apos;s results come from a sample home or from numbers you type in. They don&apos;t tell you what your home is worth. Once real data
              is connected, results will still be estimates. They are not an appraisal, a loan offer or financial advice. Before you commit to
              something big, check the numbers with a contractor, a lender or a local agent.
            </p>
          </div>
        </section>
      </div>

      <EveningSection hour="late" photo="farmhouse" labelledBy="try-title" className="about-end">
        <div className="wrap about-end__in">
          <h2 id="try-title" className="title">
            <LineReveal text="Try it today" start={IN_VIEW} />
          </h2>
          <div>
            <p className="lede">
              You don&apos;t need an account to look around. Pro and Max aren&apos;t on sale yet, but you can open a sample of each dashboard and type
              in your own numbers.
            </p>
            <div className="about-end__ways">
              <DashboardLink href="/demo-dashboard-pro?view=overview" {...dashboards}>
                <span>Explore the sample dashboards</span>
              </DashboardLink>
              <Link href="/pricing" className="text-link">
                See plans
              </Link>
            </div>
          </div>
        </div>
      </EveningSection>
    </EveningPage>
  );
}
