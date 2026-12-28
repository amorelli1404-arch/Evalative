import type { Metadata } from "next";
import Link from "next/link";
import DashboardLink from "../../components/marketing/DashboardLink";
import DawnPhoto from "../../components/marketing/cover/DawnPhoto";
import EveningPage, { PageOpener } from "../../components/marketing/page/EveningPage";
import FaqList from "../../components/marketing/page/faq/FaqList";
import { buttonProps } from "../../components/marketing/ui";
import { BOOK_DEMO, SEE_SAMPLE } from "../../lib/plan";
import { pageMetadata } from "../../lib/site";

/**
 * app/faq/page.tsx
 *
 * Every question, for agents and brokers. It opens at first light, with its
 * title in the sky over Los Angeles; below the city the ground is dark, and
 * there the questions stand in their groups. The questions and the rules for
 * their wording are in components/marketing/page/faq/questions.ts.
 */

export const metadata: Metadata = pageMetadata({
  title: "Questions and answers",
  description: "Answers for real estate agencies: how a listing is priced, where the comparable sales come from, what the plan costs and how to start.",
  path: "/faq",
});

export default function FaqPage() {
  return (
    <EveningPage hour="dawn">
      {/* .chapter and data-hour: the header takes its light or dark version from what lies under it. */}
      <section aria-labelledby="page-title" data-hour="dawn" data-theme="ivory" className="chapter faq-sky">
        <div aria-hidden="true" className="faq-sky__city">
          <DawnPhoto first />
        </div>
        <div aria-hidden="true" data-hour="late" className="chapter faq-sky__foot" />
        <PageOpener title="Questions and answers" onDark={false} lede={<p>For agents and brokers. Press a question to read the answer.</p>} />
      </section>
      <section aria-label="Questions" data-hour="late" data-theme="ink" className="chapter mk-focus-dark faq-ground">
        <FaqList />
        <section aria-labelledby="faq-end-title" className="wrap">
          <div className="faq-end">
            <h2 id="faq-end-title" className="title title--sm">
              See it for yourself.
            </h2>
            <div className="faq-end__ways">
              <Link href={BOOK_DEMO.href} {...buttonProps("gold")}>
                <span>{BOOK_DEMO.label}</span>
              </Link>
              <DashboardLink href={SEE_SAMPLE.href} className="text-link">
                {SEE_SAMPLE.label}
              </DashboardLink>
            </div>
          </div>
        </section>
      </section>
    </EveningPage>
  );
}
