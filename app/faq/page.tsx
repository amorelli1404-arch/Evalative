import DashboardLink from "../../components/marketing/DashboardLink";
import SitePage, { PageHead } from "../../components/marketing/SitePage";
import { dashboardHref } from "../../components/marketing/dashboard/links";
import FaqList from "../../components/marketing/faq/FaqList";

/** app/faq/page.tsx: "Help" in the header. The questions: components/marketing/faq/questions.ts. Metadata: ./layout.tsx. */
export default function FaqPage() {
  return (
    <SitePage>
      <PageHead title="Help and common questions">
        <p className="lede">Short answers about what Evalative does, where the numbers come from and what the plans cost.</p>
      </PageHead>
      <section aria-label="Questions" className="section section--tight">
        <div className="wrap">
          <FaqList />
          <div className="panel after">
            <h2 className="h3">Rather see it for yourself?</h2>
            <p>The sample dashboard opens without an account.</p>
            <div className="actions">
              <DashboardLink href={dashboardHref()} className="btn btn--primary">
                Open the dashboard
              </DashboardLink>
              <a href="/#demo" className="btn btn--secondary">
                View a sample comparison
              </a>
            </div>
          </div>
        </div>
      </section>
    </SitePage>
  );
}
