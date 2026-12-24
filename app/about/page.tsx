import Image from "next/image";
import Link from "next/link";
import DashboardLink from "../../components/marketing/DashboardLink";
import SitePage, { PageHead, Section } from "../../components/marketing/SitePage";
import { dashboardHref, decisionHref } from "../../components/marketing/dashboard/links";
import { PHOTOS } from "../../components/marketing/photos";
import { DEMONSTRATION_CASES, TESTIMONIALS, publishable } from "../../lib/trust";

/**
 * app/about/page.tsx
 *
 * What Evalative is, as facts, and only what one can do today. Nothing about
 * people and no praise that nobody has given: testimonials show only once
 * lib/trust.ts has real ones. Metadata: ./layout.tsx.
 */

const FACTS = [
  { title: "Independent", text: "We don't sell homes, loans or renovations, and we take no commissions or referral fees. Nothing we earn depends on what you decide." },
  { title: "Open calculations", text: "Every answer shows the figures and the steps behind it. Change one in the dashboard and the result updates right away." },
  { title: "Your figures stay with you", text: "What you type into a sample dashboard stays in your own browser. We don't look up addresses." },
];

export default function AboutPage() {
  const testimonials = publishable(TESTIMONIALS);
  return (
    <SitePage>
      <PageHead title="A second opinion on your biggest property decisions">
        <p className="lede">
          Your home is likely the biggest thing you own. Evalative shows what each choice would cost or earn you before you decide, and how the answer was
          worked out.
        </p>
      </PageHead>

      <Section id="independence" title="What we stand for" isRaised>
        <div className="split">
          <dl className="trust__points trust__points--single">
            {FACTS.map(({ title, text }) => (
              <div key={title}>
                <dt>{title}</dt>
                <dd>{text}</dd>
              </div>
            ))}
          </dl>
          <Image src={PHOTOS.kitchen.src} alt={PHOTOS.kitchen.alt} width={1200} height={800} sizes="(min-width: 1024px) 560px, 100vw" className="photo" />
        </div>
      </Section>

      {testimonials.length > 0 ? (
        <Section id="words" title="What people say">
          <ul className="columns columns--3">
            {testimonials.map(({ quote, name, detail }) => (
              <li key={`${name} ${quote}`}>
                <blockquote>{quote}</blockquote>
                <p>
                  <strong>{name}</strong>, {detail}
                </p>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}

      <Section
        id="examples"
        title="Check it before you trust it"
        lede="These are examples, not customers. Each uses our sample home and the same formulas you'll use. Open one and change any figure."
      >
        <ul className="examples">
          {DEMONSTRATION_CASES.map(({ id, question, answer, difference, dependence }) => (
            <li key={id} className="panel">
              <p className="tag">Sample figures</p>
              <h3>{question}</h3>
              <p>
                <strong>{answer}.</strong> {difference}.
              </p>
              <p>{dependence}</p>
              <DashboardLink href={decisionHref(id)} className="link">
                Open this example<span className="sr-only">: {question}</span>
              </DashboardLink>
            </li>
          ))}
          <li className="panel">
            <p className="tag">Example report</p>
            <h3>What would I take to my agent or lender?</h3>
            <p>
              <strong>One report</strong> to print or save as a PDF.
            </p>
            <p>It holds the answer, the figures behind it, what could change it and every assumption.</p>
            <DashboardLink href={dashboardHref("export")} className="link">
              Open the example report
            </DashboardLink>
          </li>
        </ul>
        <p className="fine">The dashboard keeps your changes in this browser. To see the examples as they were, reset the inputs under Investment.</p>
      </Section>

      <Section id="limits" title="What the numbers are, and aren't" isRaised>
        <div className="prose">
          <p>
            Every result is an estimate, as good as the figures behind it. It isn&apos;t an appraisal, a loan offer or financial advice. Before you commit to
            something big, check the figures with a contractor, a lender or a local agent.
          </p>
          <div className="actions">
            <DashboardLink href={dashboardHref()} className="btn btn--primary">
              Open the dashboard
            </DashboardLink>
            <Link href="/pricing" className="btn btn--secondary">
              See plans and pricing
            </Link>
          </div>
        </div>
      </Section>
    </SitePage>
  );
}
