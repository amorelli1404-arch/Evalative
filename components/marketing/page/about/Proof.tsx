// components/marketing/page/about/Proof.tsx
//
// "Check it before you trust it": two worked examples and an example report,
// all of the sample home and marked as such. Above them, once there are any,
// the words of real people who agreed to be quoted (lib/trust.ts).

import DashboardLink from "../../DashboardLink";
import { dashboardHref, decisionHref } from "../../dashboard/links";
import StaggerRise from "../../motion/StaggerRise";
import { StatusTag } from "../../ui";
import { DEMONSTRATION_CASES, TESTIMONIALS, publishable, type Testimonial } from "../../../../lib/trust";

function Words({ testimonials }: { testimonials: readonly Testimonial[] }) {
  if (testimonials.length === 0) return null;
  return (
    <section aria-labelledby="words-title" className="about-words">
      <h3 id="words-title" className="title title--sm">
        What people say
      </h3>
      <ul role="list">
        {testimonials.map(({ quote, name, detail }) => (
          <li key={`${name} ${quote}`}>
            <figure>
              <blockquote>{quote}</blockquote>
              <figcaption>
                <strong>{name}</strong> {detail}
              </figcaption>
            </figure>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function Proof() {
  return (
    <section aria-labelledby="proof-title" className="wrap about-proof">
      <h2 id="proof-title" className="title">
        Check it before you trust it
      </h2>
      <p className="about-proof__lede">
        These are demonstration cases, not customers. Each one is our sample home, worked out by the same formulas you&apos;ll use. Open one and
        change any number. The dashboard keeps your changes; to see these cases again, reset the inputs under Investment.
      </p>
      <Words testimonials={publishable(TESTIMONIALS)} />
      <StaggerRise as="ul" role="list" className="about-proof__cases">
        {DEMONSTRATION_CASES.map(({ id, question, answer, difference, dependence }) => (
          <li key={id} data-rise="">
            <StatusTag tone="sample" onDark>
              Demonstration case
            </StatusTag>
            <h3>{question}</h3>
            <p className="about-proof__answer">
              <span className="figure">{answer}</span> {difference}
            </p>
            <p>{dependence}</p>
            <DashboardLink href={decisionHref(id)} className="text-link">
              <span>
                Open this case<span className="sr-only">: {question}</span>
              </span>
            </DashboardLink>
          </li>
        ))}
        <li data-rise="">
          <StatusTag tone="sample" onDark>
            Example report
          </StatusTag>
          <h3>What would I take to my agent or lender?</h3>
          <p className="about-proof__answer">
            <span className="figure">One report</span> to print or save as a PDF
          </p>
          <p>The answer, the numbers behind it, what could change it and every assumption, on paper.</p>
          <DashboardLink href={dashboardHref("export")} className="text-link">
            Open the example report
          </DashboardLink>
        </li>
      </StaggerRise>
    </section>
  );
}
