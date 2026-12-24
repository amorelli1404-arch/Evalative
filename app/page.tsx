import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import DashboardLink from "../components/marketing/DashboardLink";
import PlanCards from "../components/marketing/PlanCards";
import SitePage, { Section } from "../components/marketing/SitePage";
import { DASHBOARD_VIEWS, PICTURE_SIZES, pictureSrc } from "../components/marketing/dashboard/views";
import { dashboardHref, decisionHref, pictureHref } from "../components/marketing/dashboard/links";
import OpenLinked from "../components/marketing/faq/OpenLinked";
import Question from "../components/marketing/faq/Question";
import { HOME_QUESTIONS } from "../components/marketing/faq/homeQuestions";
import SampleComparison from "../components/marketing/home/SampleComparison";
import { COMPARISONS, SAMPLE_LINE, WORKED_EXAMPLE, type CalculationLine } from "../components/marketing/home/comparisons";
import { PHOTOS } from "../components/marketing/photos";
import { WORKS_TODAY } from "../components/marketing/roadmapData";
import { SITE_NAME, SITE_SOCIAL_DESCRIPTION, SITE_STRUCTURED_DESCRIPTION, SITE_TITLE } from "../lib/site";
import type { DecisionId } from "../lib/decisions";

/**
 * app/page.tsx
 *
 * The homepage: what Evalative does, one comparison to try, the dashboard, the
 * four tools, how it works, how it calculates, the prices and the questions.
 * Everything is in the HTML; nothing waits for a script or an animation.
 * The ids of the sections are addresses (components/marketing/sections.ts).
 */

export const metadata: Metadata = {
  alternates: { canonical: "/" },
  openGraph: { title: SITE_TITLE, description: SITE_SOCIAL_DESCRIPTION, siteName: SITE_NAME, type: "website", url: "/" },
};

/** So that search engines can describe the product. The offer is the Free plan. */
const STRUCTURED_DATA = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: SITE_NAME,
  applicationCategory: "FinanceApplication",
  operatingSystem: "All",
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  description: SITE_STRUCTURED_DESCRIPTION,
};

const TOOLS: readonly { id: DecisionId; title: string; text: string; enter: string; action: string }[] = [
  {
    id: "rent_vs_buy",
    title: "Buy or rent",
    text: "Compare the costs of buying a home with the cost of continuing to rent.",
    enter: "Home price, down payment, mortgage rate, rent",
    action: "Compare buying and renting",
  },
  {
    id: "sell_vs_rent",
    title: "Sell or rent out",
    text: "Compare what a sale would leave you with rental income and the costs of keeping the home.",
    enter: "Home value, loan balance, expected rent",
    action: "Compare selling and renting out",
  },
  {
    id: "renovate_vs_sell",
    title: "Renovate or sell",
    text: "Compare the cost of the work with the estimated change in the home's value.",
    enter: "Project cost, months of work, value added",
    action: "Compare renovating and selling",
  },
  {
    id: "refinance",
    title: "Refinance or keep your mortgage",
    text: "Compare loan payments and refinancing costs over the years you plan to stay.",
    enter: "Loan balance, current rate, new rate, fees",
    action: "Compare the two loans",
  },
];

const STEPS = [
  { title: "Choose a property or the sample home", text: "Start with the sample home to look around, or add a home of your own. You can save up to 12 in your browser." },
  { title: "Enter or review your figures", text: "Price, loan, rent, taxes and how long you plan to stay. Figures you haven't changed are marked, so you always know what is yours." },
  { title: "Compare the results", text: "See which choice leaves you better off, by how much, and which figure could change the answer. Print it or save it as a PDF." },
];

const PRINCIPLES = [
  { title: "Every assumption can be changed", text: "Change a price, a rate or a rent in the dashboard and the result updates right away." },
  { title: "Samples are labeled", text: "Sample homes, example prices and example neighborhood figures say so wherever they appear." },
  { title: "No commissions or referral fees", text: "We don't sell homes, loans or renovations. Our business is our plans and reports." },
  { title: "What an estimate can't tell you", text: "Results depend on figures nobody can know for certain, such as future home prices. An estimate is not an appraisal, a loan offer or financial advice." },
];

function Sum({ title, lines, total }: { title: string; lines: readonly CalculationLine[]; total: string }) {
  return (
    <table>
      <caption>{title}</caption>
      <tbody>
        {lines.map(({ label, amount }) => (
          <tr key={label}>
            <th scope="row">{label}</th>
            <td>{amount}</td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <th scope="row">Net cost</th>
          <td>{total}</td>
        </tr>
      </tfoot>
    </table>
  );
}

export default function HomePage() {
  const [wide, middle, phone] = PICTURE_SIZES;
  return (
    <SitePage>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(STRUCTURED_DATA) }} />
      <OpenLinked />

      <section aria-labelledby="page-title" className="hero">
        <div className="wrap hero__in">
          <div className="hero__text">
            <h1 id="page-title">Make more confident decisions about your home.</h1>
            <p className="lede">
              Evalative helps you compare buying, renting, selling, renovating and refinancing, with calculations you can check line by line.
            </p>
            <div className="actions">
              <DashboardLink href={dashboardHref()} className="btn btn--primary">
                Open the dashboard
              </DashboardLink>
              <a href="#demo" className="btn btn--secondary">
                View a sample comparison
              </a>
            </div>
            <p className="hero__note">Explore the sample dashboard without creating an account.</p>
          </div>
          <div className="hero__picture">
            <Image src={PHOTOS.farmhouse.src} alt={PHOTOS.farmhouse.alt} width={1200} height={800} priority sizes="(min-width: 1024px) 600px, 100vw" />
          </div>
        </div>
      </section>

      <Section
        id="demo"
        title="See a sample comparison"
        isRaised
        lede={`Choose a question. Every figure below is an example: ${SAMPLE_LINE}.`}
      >
        <span id="decisions" />
        <SampleComparison comparisons={COMPARISONS} />
      </Section>

      <Section id="dashboard" title="All your figures in one dashboard" lede="This is the comparison page of the sample dashboard. Enter your own figures once and every page uses them.">
        <DashboardLink href={pictureHref("capital_decision")} className="shot">
          <picture>
            <source media={wide.media} srcSet={pictureSrc("capital_decision", "wide")} width={wide.width} height={wide.height} />
            <source media={middle.media} srcSet={pictureSrc("capital_decision", "middle")} width={middle.width} height={middle.height} />
            {/* eslint-disable-next-line @next/next/no-img-element -- three pictures for three window sizes, already compressed */}
            <img
              src={pictureSrc("capital_decision", "phone")}
              width={phone.width}
              height={phone.height}
              loading="lazy"
              alt="The sample dashboard comparing four decisions, with the answer, the main reason and what it depends on most. Opens the dashboard."
            />
          </picture>
        </DashboardLink>
        <ul className="columns columns--3">
          {DASHBOARD_VIEWS.map(({ id, title, text }) => (
            <li key={id}>
              <h3>{title}</h3>
              <p>{text}</p>
              <DashboardLink href={pictureHref(id)} className="link">
                Open this page<span className="sr-only">: {title}</span>
              </DashboardLink>
            </li>
          ))}
        </ul>
        <p className="fine">Figures are for the sample home.</p>
      </Section>

      <Section id="tools" title="Tools for four common decisions" isRaised lede="Each one opens in the sample dashboard, ready for your own figures.">
        <ul className="tools">
          {TOOLS.map(({ id, title, text, enter, action }) => (
            <li key={id} className="panel">
              <h3>{title}</h3>
              <p>{text}</p>
              <p className="tools__enter">
                <strong>You enter:</strong> {enter}
              </p>
              <DashboardLink href={decisionHref(id)} className="link">
                {action}
              </DashboardLink>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="how-it-works" title="How it works">
        <ol className="columns columns--3 steps">
          {STEPS.map(({ title, text }) => (
            <li key={title}>
              <h3>{title}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ol>
      </Section>

      <Section id="trust" title="See how the calculation works" isRaised lede="Here is the buy or rent comparison for the sample home, added up line by line. The dashboard does the same with your figures.">
        <span id="independence" />
        <div className="trust">
          <div className="sums panel">
            <p className="tag">Sample figures</p>
            <Sum title="Keep renting" lines={WORKED_EXAMPLE.rent} total={WORKED_EXAMPLE.rentTotal} />
            <Sum title="Buy the home" lines={WORKED_EXAMPLE.buy} total={WORKED_EXAMPLE.buyTotal} />
            <p className="sums__difference">
              The difference is <strong>{WORKED_EXAMPLE.difference}</strong>.
            </p>
            <p className="fine">Rounded to the dollar. Closing costs, rent increases and what the down payment could earn elsewhere are not counted here.</p>
          </div>
          <dl className="trust__points">
            {PRINCIPLES.map(({ title, text }) => (
              <div key={title}>
                <dt>{title}</dt>
                <dd>{text}</dd>
              </div>
            ))}
          </dl>
        </div>
      </Section>

      <Section id="pricing" title="Plans and pricing" lede="Nothing is charged today. You can explore the sample dashboards for free before you think about a plan.">
        <PlanCards />
        <p className="after">
          <Link href="/pricing#compare" className="link">
            Compare every feature
          </Link>
        </p>
      </Section>

      <Section id="faq" title="Common questions" isRaised>
        <div className="questions">
          {/* An older address of the first question. */}
          <span id="roadmap" />
          <Question id="works-today" question="What can I do here today?">
            <ul className="plain-list">
              {WORKS_TODAY.map(({ title, body, href, linkLabel }) => (
                <li key={title}>
                  <strong>{title}.</strong> {body} <a href={href}>{linkLabel}</a>
                </li>
              ))}
            </ul>
          </Question>
          {Object.values(HOME_QUESTIONS).map(({ q, a }) => (
            <Question key={q} question={q}>
              <p>{a}</p>
            </Question>
          ))}
        </div>
        <p className="after">
          <Link href="/faq" className="link">
            Read all questions
          </Link>
        </p>
      </Section>

      <Section id="flight" title="Optional: a 3D flight through a home">
        {/* Older addresses of this part. */}
        <span id="tours" />
        <div className="flight">
          <p>
            Fly through a 3D scan of a demo home for 39 seconds and see example prices for twelve pieces of furniture. It isn&apos;t part of any comparison, and
            you don&apos;t need it to use Evalative. It downloads about 11 MB, so Wi-Fi is best.
          </p>
          {/* A page of its own without the site's scripts: a plain link. */}
          <a href="/flight" className="btn btn--secondary">
            Start the 3D flight
          </a>
        </div>
      </Section>
    </SitePage>
  );
}
