import type { Metadata } from "next";
import Link from "next/link";
import EveningPage, { EveningSection, PageOpener } from "../../components/marketing/page/EveningPage";
import FloorPlan from "../../components/marketing/page/about/FloorPlan";
import Footing from "../../components/marketing/page/about/Footing";
import HouseSteps from "../../components/marketing/page/about/HouseSteps";
import { StatusTag, buttonProps } from "../../components/marketing/ui";
import "../../components/marketing/page/about.css";

/**
 * app/about/page.tsx
 *
 * What Evalative is, stated as facts about Evalative (never as criticism
 * of agents, lenders or contractors). Behaviour is scoped to the sample
 * demo and sample dashboards: all figures today are sample data. No
 * founding-member pricing or scarcity lines, and nothing about people
 * (not confirmed by the founder).
 *
 * The page is a set of house drawings: the plan (the questions are its
 * rooms), the house going up (the steps of the demo), a cut through the
 * ground (independence is what it stands on) and the sheet with the notes.
 */

export const metadata: Metadata = {
  title: "About",
  description:
    "Evalative is an early-stage, independent project: formula-built verdicts on renovating, selling, renting or buying a home. Working prototype on sample data.",
  alternates: { canonical: "/about" },
};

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

export default function AboutPage() {
  return (
    <EveningPage hour="ember">
      <EveningSection hour="ember" photo="living" labelledBy="page-title">
        <PageOpener
          title="A straight answer on your biggest property decisions"
          lede={<p>Formulas run the numbers. We don&apos;t take commissions or referral fees.</p>}
          house="works"
          houseHour="sunset"
        />
        <div className="photo-body">
          <div className="page-wrap about-intro" data-quiet="">
            <p className="about-intro__lead">
              Evalative is an early-stage, independent project. It gives a second opinion on renovating, selling, renting or buying a home. We
              don&apos;t sell homes, loans or renovations, and we don&apos;t take commissions or referral fees.
            </p>
            <div className="about-intro__state">
              <StatusTag tone="sample" onDark />
              <p>Evalative is a working prototype. All figures today are sample data on a fixed sample home.</p>
            </div>
          </div>
          <section className="page-wrap about-plan" aria-labelledby="questions-title">
            <h2 id="questions-title" className="about-h2 solid" data-quiet="">
              The questions it answers
            </h2>
            <FloorPlan rooms={QUESTIONS} planned="Refinance is planned. It's last in our build order." />
          </section>
        </div>
      </EveningSection>

      <EveningSection hour="blue" photo="facade" labelledBy="steps-title" street className="about-hour--steps">
        <div className="photo-body about-steps">
          <div className="page-wrap">
            <h2 id="steps-title" className="about-h2 solid" data-quiet="">
              How the sample demo works
            </h2>
            <HouseSteps steps={STEPS} />
          </div>
        </div>
      </EveningSection>

      <EveningSection hour="night" photo="farmhouse" labelledBy="independence-title" street>
        <div className="photo-body about-ground">
          <Footing title="Independence" stones={INDEPENDENCE}>
            <p>
              In the sample dashboards, each result shows its working, so you can see which numbers led to it. Change an assumption there and the
              figures update straight away.
            </p>
          </Footing>
          <div className="about-notes-wrap">
            <div className="page-wrap">
              <div className="paper about-notes" data-lit="">
                <section aria-labelledby="numbers-title">
                  <h2 id="numbers-title">What the numbers are, and aren&apos;t</h2>
                  <p>
                    All figures today are sample data on a fixed sample home, not estimates for your property. Once live data is connected, results
                    will be estimates to help you decide. They are not an appraisal, a loan offer, or financial advice. Before you commit to
                    something big, check the numbers with a contractor, lender, or local agent.
                  </p>
                </section>
                <section aria-labelledby="try-title">
                  <h2 id="try-title">Try it today</h2>
                  <p>
                    Paid plans aren&apos;t on sale yet, and nothing is charged. Pricing terms will be published before anyone is charged. In the
                    meantime you can explore the sample Pro and Max dashboards.
                  </p>
                  <div className="about-notes__act">
                    <Link href="/demo-dashboard-pro" {...buttonProps("gold")}>
                      Explore the sample dashboards
                    </Link>
                    <Link href="/pricing" {...buttonProps("outlineLight")}>
                      See plans
                    </Link>
                  </div>
                </section>
              </div>
            </div>
          </div>
        </div>
      </EveningSection>
    </EveningPage>
  );
}
