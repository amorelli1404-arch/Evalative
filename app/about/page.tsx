import type { Metadata } from "next";
import Link from "next/link";
import DashboardLink from "@/components/marketing/DashboardLink";
import PartIntro from "../../components/marketing/chapters/PartIntro";
import DashboardSample from "../../components/marketing/dashboard/DashboardSample";
import DuskPhoto from "../../components/marketing/independence/DuskPhoto";
import MethodScene from "../../components/marketing/method/MethodScene";
import LineReveal from "../../components/marketing/motion/LineReveal";
import StaggerRise from "../../components/marketing/motion/StaggerRise";
import EveningPage, { EveningSection } from "../../components/marketing/page/EveningPage";
import Proof from "../../components/marketing/page/about/Proof";
import { OPEN_DASHBOARD, dashboardHref, decisionHref } from "../../components/marketing/dashboard/links";
import { buttonProps } from "../../components/marketing/ui";
import "../../components/marketing/independence.css"; // .dusk, the photo behind the independence statement
import "../../components/marketing/page/about.css";

/**
 * app/about/page.tsx
 *
 * What Evalative is, stated as facts about Evalative (never as criticism
 * of agents, lenders or contractors), and only what a visitor can do today:
 * figures are samples or the visitor's own. No founding-member pricing or
 * scarcity lines, and nothing about people (not confirmed by the founder).
 *
 *   a house at dusk   the promise
 *   dark ground       what it is, the questions it answers
 *   Los Angeles       how it works, with the sample home's numbers (#how-it-works)
 *   a dining room     three pages of the sample dashboard (#dashboard)
 *   dark ground       demonstration cases
 *   Long Beach        independence
 *   dark ground       what the numbers are
 *   the farmhouse     the way into the sample dashboard
 */

export const metadata: Metadata = {
  title: "About",
  description:
    "Evalative is an independent second opinion on renovating, selling, renting or buying a home. We take no commissions and no referral fees.",
  alternates: { canonical: "/about" },
};

const QUESTIONS: { question: string; answer: string; href: string; link: string }[] = [
  { question: "Should I renovate now or wait?", answer: "Compares what a project costs with how much of it comes back when you sell.", href: "/?decision=renovation_evaluation#demo", link: "See the answer" },
  { question: "Should I sell or rent it out?", answer: "Compares selling now with keeping the home as a rental.", href: "/?decision=sell_vs_rent#demo", link: "See the answer" },
  { question: "Should I buy or keep renting?", answer: "Adds up the main costs of each choice over the years you plan to stay.", href: "/?decision=rent_vs_buy#demo", link: "See the answer" },
  { question: "Should I refinance or keep my rate?", answer: "Refinancing means a new loan in place of the old one. Type in the rate and fees a lender offered you, and see which loan costs less.", href: decisionHref("refinance"), link: "Compare loans" },
];

/** A heading appears together with the text under it, which is there from the start. */
const IN_VIEW = "top 92%";

/** From a few roofs back to the whole city. */
const PULL_BACK = { from: 2.2, origin: "44% 62%", settle: "-20%" };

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
            Your home is likely the biggest thing you own. Evalative shows you what each choice would cost or earn you, before you decide.
          </p>
          <div data-rise="">
            <p>Open the dashboard with our sample home, or type in your own numbers. It&apos;s free to try, and you don&apos;t need an account.</p>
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
      </div>

      <EveningSection id="how-it-works" hour="night" photo="city" zoom={PULL_BACK} labelledBy="how-it-works-title">
        <MethodScene />
      </EveningSection>

      <EveningSection id="dashboard" hour="blue" photo="living" labelledBy="dashboard-title">
        <div className="board-view">
          <div className="wrap board-view__open">
            <PartIntro
              id="dashboard"
              name="See your dashboard"
              text="A dashboard keeps it all in one place: your answer, your monthly costs, and a report you can print."
              className="board-view__intro"
            />
          </div>
          <div className="wrap">
            <DashboardSample />
          </div>
        </div>
      </EveningSection>

      <div data-hour="late" data-theme="ink" className="chapter mk-focus-dark about-ground about-ground--proof">
        <Proof />
      </div>

      <section aria-labelledby="independence-title" data-hour="deep" data-theme="ink" className="chapter mk-focus-dark about-stand">
        <DuskPhoto />
        <div className="wrap">
          <h2 id="independence-title" className="title">
            <LineReveal text="We don't sell homes, loans or renovations." start={IN_VIEW} />{" "}
            <LineReveal text="We don't take commissions or referral fees." start={IN_VIEW} className="about-stand__second" />
          </h2>
          <StaggerRise className="about-stand__facts">
            <p data-rise="">Our business is our plans and reports. Nothing we earn depends on what you decide.</p>
            <p data-rise="">You can check our math. Every answer shows the numbers behind it. In the dashboard, change one and the result updates right away.</p>
          </StaggerRise>
        </div>
      </section>

      <div data-hour="late" data-theme="ink" className="chapter mk-focus-dark about-ground">
        <section aria-labelledby="numbers-title" className="wrap">
          <div className="about-means">
            <h2 id="numbers-title" className="title title--sm">
              What the numbers are, and aren&apos;t
            </h2>
            <p>
              Every result is an estimate, as good as the numbers behind it. It isn&apos;t an appraisal, a loan offer or financial advice. Before you
              commit to something big, check the numbers with a contractor, a lender or a local agent.
            </p>
          </div>
        </section>
      </div>

      <EveningSection hour="late" photo="farmhouse" labelledBy="try-title" className="about-end">
        <div className="wrap about-end__in">
          <h2 id="try-title" className="title">
            <LineReveal text="See it for yourself" start={IN_VIEW} />
          </h2>
          <div>
            <p className="lede">
              Open the dashboard, look around the sample home, then type in your own numbers. No account and no credit card needed.
            </p>
            <div className="about-end__ways">
              <DashboardLink href={dashboardHref()} {...dashboards}>
                <span>{OPEN_DASHBOARD}</span>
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
