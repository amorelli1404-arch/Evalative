import type { Metadata } from "next";
import Link from "next/link";
import DashboardLink from "../components/marketing/DashboardLink";
import { OPEN_DASHBOARD, dashboardHref } from "../components/marketing/dashboard/links";
import EveningPage, { EveningSection } from "../components/marketing/page/EveningPage";
import LineReveal from "../components/marketing/motion/LineReveal";
import { buttonProps } from "../components/marketing/ui";
import "../components/marketing/page/not-found.css";

/**
 * app/not-found.tsx
 *
 * Every address without a page: what happened in one large line, and two ways
 * on. The photo is a dining room nobody sits in, with the sea behind it.
 */

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <EveningPage hour="dusk">
      <EveningSection hour="dusk" photo="living" labelledBy="page-title" className="nowhere">
        <div className="page-open">
          <div className="page-open__in">
            <h1 id="page-title" tabIndex={-1} data-page-title="" className="title">
              <LineReveal text="No page at this address" start="top bottom" />
            </h1>
            <p className="lede page-open__lede">The link may be out of date, or the address may have a typo.</p>
            <div className="page-open__more nowhere__ways">
              <Link href="/" {...buttonProps("gold")}>
                <span>Go to the homepage</span>
              </Link>
              <DashboardLink href={dashboardHref()} className="text-link">
                {OPEN_DASHBOARD}
              </DashboardLink>
            </div>
          </div>
        </div>
      </EveningSection>
    </EveningPage>
  );
}
