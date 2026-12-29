import Link from "next/link";
import { BOOK_DEMO, SEE_SAMPLE } from "../../lib/plan";
import Logo from "./Logo";
import DashboardLink from "./DashboardLink";
import { COPYRIGHT_YEAR, SITE_FACTS } from "./roadmapData";
import { PHOTO_CREDIT_LINE } from "./chapters/photos";
import "./closing/footer.css";

/**
 * components/marketing/Footer.tsx
 *
 * Shared footer, rendered on every page, so the homepage anchors are written
 * as "/#..." and work from anywhere. No contact details, by the founder's
 * decision: "Book a demo" leads to the inquiry form.
 *
 * No hooks, so it can render as a server component. The copyright year is
 * a constant (COPYRIGHT_YEAR in roadmapData.ts), never new Date(): the
 * footer is also rendered inside prerendered client trees, and a computed
 * year would cause a hydration mismatch after New Year.
 *
 * It begins with the wordmark. On the homepage it has no ground of its own: it
 * stands on the photo of the last page (closing/LastPage.tsx, last-page.css).
 *
 * The facts come from SITE_FACTS (roadmapData.ts).
 * The credit line is PHOTO_CREDIT_LINE from photos.ts. `data-site-footer` is
 * what useActiveChapter watches to hide the rail; `data-hour` keeps the
 * header dark over it (useHourUnderBar in site-header/headerHooks.ts).
 */
type FooterLink = { label: string; href: string };

const COLUMNS: { title: string; links: FooterLink[] }[] = [
  {
    title: "Product",
    links: [{ label: "Our purpose", href: "/#our-purpose" }, { label: "Pricing", href: "/pricing" }, SEE_SAMPLE, { label: "3D flight", href: "/flight" }, BOOK_DEMO],
  },
  {
    title: "Company",
    links: [
      { label: "About", href: "/about" },
      { label: "Privacy", href: "/privacy" },
      { label: "Terms", href: "/terms" },
    ],
  },
  {
    title: "Help",
    links: [
      { label: "Questions", href: "/faq" },
      { label: "Log in", href: "/sign-in" },
    ],
  },
];

export default function Footer() {
  return (
    <footer data-site-footer="" data-hour="late" className="site-footer mk-focus-dark">
      <div className="site-footer__in">
        <div className="site-footer__top">
          <div className="site-footer__about">
            <p data-footer-logo="">
              <Logo onDark height={30} />
            </p>
            <p>
              Evalative helps real estate agencies in the United States price listings and explain the price to their clients.
            </p>
          </div>
          <nav id="site-links" aria-label="Footer">
            {COLUMNS.map((col) => (
              <div key={col.title}>
                <p className="site-footer__name">{col.title}</p>
                <ul>
                  {col.links.map((l) => {
                    // The 3D flight is a page of its own, outside the app (public/flight): a plain link.
                    const To = l.href === SEE_SAMPLE.href ? DashboardLink : l.href === "/flight" ? "a" : Link;
                    return (
                      <li key={l.label}>
                        <To href={l.href}>{l.label}</To>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        <dl data-footer-status="">
          {SITE_FACTS.map((f) => (
            <div key={f.k}>
              <dt>{f.k}</dt>
              <dd>{f.v}</dd>
            </div>
          ))}
        </dl>

        <div className="site-footer__small">
          <div>
            <p>
              Evalative is not a real estate brokerage, lender or appraiser and does not provide financial, legal or tax advice. Its results are
              estimates and comparative market analyses, not appraisals. The clients, listings and figures shown on this site are sample data. The 3D flight
              shows a sample home with sample prices.
            </p>
            <p>© {COPYRIGHT_YEAR} Evalative</p>
          </div>
          <p data-footer-credit="">{PHOTO_CREDIT_LINE}</p>
        </div>
      </div>
    </footer>
  );
}
