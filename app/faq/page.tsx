import type { Metadata } from "next";
import Link from "next/link";
import DashboardLink from "@/components/marketing/DashboardLink";
import DawnPhoto from "../../components/marketing/cover/DawnPhoto";
import EveningPage, { PageOpener } from "../../components/marketing/page/EveningPage";
import FaqList from "../../components/marketing/page/faq/FaqList";
import { buttonProps } from "../../components/marketing/ui";

/**
 * app/faq/page.tsx
 *
 * The long-form FAQ. It opens at first light, with its title in the sky over
 * Los Angeles; below the city the ground is dark, and there the fifteen
 * questions stand in four groups. The questions and the rules for their
 * wording are in components/marketing/page/faq/questions.ts.
 */

export const metadata: Metadata = {
  title: "FAQ",
  description: "Straight answers about Evalative: what you can use today, what is planned, where the figures come from, what the plans cost and how we make money.",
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
          title="Frequently asked questions"
          onDark={false}
          lede={
            <p>
              Evalative is a working prototype. You can try it with a sample home or with your own numbers. Anything you can&apos;t use yet is marked as
              planned.
            </p>
          }
        />
      </section>
      <section aria-label="Questions" data-hour="late" data-theme="ink" className="chapter mk-focus-dark faq-ground">
        <FaqList />
        <section aria-labelledby="faq-end-title" className="wrap">
          <div className="faq-end">
            <h2 id="faq-end-title" className="title title--sm">
              See a verdict on the sample home.
            </h2>
            <div className="faq-end__ways">
              <Link href="/#demo" className={primary.className} style={primary.style}>
                <span>Try the quick demo</span>
              </Link>
              <DashboardLink href="/demo-dashboard-pro?view=overview" className="text-link">
                Explore the sample dashboards
              </DashboardLink>
            </div>
          </div>
        </section>
      </section>
    </EveningPage>
  );
}
