import type { Metadata } from "next";
import Link from "next/link";
import DashboardLink from "@/components/marketing/DashboardLink";
import DawnPhoto from "../../components/marketing/cover/DawnPhoto";
import EveningPage, { PageOpener } from "../../components/marketing/page/EveningPage";
import FaqList from "../../components/marketing/page/faq/FaqList";
import { OPEN_DASHBOARD, dashboardHref } from "../../components/marketing/dashboard/links";
import { buttonProps } from "../../components/marketing/ui";

/**
 * app/faq/page.tsx
 *
 * The long-form FAQ. It opens at first light, with its title in the sky over
 * Los Angeles; below the city the ground is dark, and there the thirteen
 * questions stand in three groups. The questions and the rules for their
 * wording are in components/marketing/page/faq/questions.ts.
 */

export const metadata: Metadata = {
  title: "Common questions",
  description: "Answers about Evalative: what it does, where the numbers come from, what the plans cost and how we make money.",
  alternates: { canonical: "/faq" },
};

export default function FaqPage() {
  const primary = buttonProps("gold");
  return (
    <EveningPage hour="dawn">
      {/* .chapter and data-hour: the header takes its light or dark version from what lies under it. */}
      <section aria-labelledby="page-title" data-hour="dawn" data-theme="ivory" className="chapter faq-sky">
        <div aria-hidden="true" className="faq-sky__city">
          <DawnPhoto first />
        </div>
        <div aria-hidden="true" data-hour="late" className="chapter faq-sky__foot" />
        <PageOpener
          title="Common questions"
          onDark={false}
          lede={
            <p>Press a question to read the answer.</p>
          }
        />
      </section>
      <section aria-label="Questions" data-hour="late" data-theme="ink" className="chapter mk-focus-dark faq-ground">
        <FaqList />
        <section aria-labelledby="faq-end-title" className="wrap">
          <div className="faq-end">
            <h2 id="faq-end-title" className="title title--sm">
              See it for yourself.
            </h2>
            <div className="faq-end__ways">
              <DashboardLink href={dashboardHref()} className={primary.className} style={primary.style}>
                <span>{OPEN_DASHBOARD}</span>
              </DashboardLink>
              <Link href="/#demo" className="text-link">
                See a sample answer
              </Link>
            </div>
          </div>
        </section>
      </section>
    </EveningPage>
  );
}
