import type { Metadata } from "next";
import Link from "next/link";
import SitePage, { PageHead } from "../components/marketing/SitePage";

export const metadata: Metadata = { title: "Page not found" };

/** app/not-found.tsx: every address without a page, and three ways on. */
export default function NotFound() {
  return (
    <SitePage>
      <PageHead title="We can't find that page">
        <p className="lede">The link may be out of date, or the address may have a typo.</p>
        <div className="actions">
          <Link href="/" className="btn btn--primary">
            Go to the homepage
          </Link>
          <Link href="/#dashboard" className="btn btn--secondary">
            See the dashboard
          </Link>
          <Link href="/faq" className="btn btn--secondary">
            Get help
          </Link>
        </div>
      </PageHead>
    </SitePage>
  );
}
