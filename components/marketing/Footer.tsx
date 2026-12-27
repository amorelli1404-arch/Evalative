import Link from "next/link";
import Logo from "./Logo";
import DashboardLink from "./DashboardLink";
import { OPEN_DASHBOARD, dashboardHref } from "./dashboard/links";
import { COPYRIGHT_YEAR, SITE_FACTS } from "./roadmapData";
import { PHOTO_CREDIT_LINE } from "./chapters/photos";
import { whenServiceIsOn } from "../../lib/api/config";
import "./closing/footer.css";

/**
 * components/marketing/Footer.tsx
 *
 * Shared footer (design brief §2.14). Rendered on every page, so the
 * homepage anchors are written as "/#..." and work from anywhere. No contact
 * details by founder decision: "Contact Sales" leads to
 * the inquiry form.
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
 * header dark over it (Header.tsx useHourUnderBar).
 */
/** `plain`: a static page, which needs a plain <a> (a hard navigation). */
type FooterLink = { label: string; href: string; plain?: boolean };

const COLUMNS: { title: string; links: FooterLink[] }[] = [
  {
    title: "Company",
    links: [
      { label: "About", href: "/about" },
      { label: "Contact Sales", href: "/contact-sales" },
      { label: "Privacy", href: "/privacy" },
      { label: "Terms", href: "/terms" },
    ],
  },
  {
    title: "Product",
    links: [
      { label: "Pricing", href: "/#pricing" },
      { label: "One-time report", href: "/property-report" },
      { label: OPEN_DASHBOARD, href: dashboardHref() },
      { label: "See a sample answer", href: "/#demo" },
      { label: "Home in 3D", href: "/flight", plain: true },
    ],
  },
  {
    title: "Help",
    links: [
      { label: "How it works", href: "/#how-it-works" },
      { label: "What you can do today", href: "/#works-today" },
      { label: "Common questions", href: "/faq" },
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
              Evalative helps you decide whether to renovate, sell, rent or buy a home in the United States, and shows you the math.
            </p>
          </div>
          <nav id="site-links" aria-label="Footer">
            {COLUMNS.map((col) => (
              <div key={col.title}>
                <p className="site-footer__name">{col.title}</p>
                <ul>
                  {col.links.map((l) => {
                    const To = l.plain ? "a" : l.href.startsWith("/demo-dashboard") ? DashboardLink : Link;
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
              Evalative is not a real-estate brokerage, lender or appraiser and does not provide financial, legal or tax advice. Figures on this site
              come from {whenServiceIsOn("a home you look up by its address, ", "")}a sample home, sample market data or numbers you type in. The 3D flight shows a demo home from a public 3D scan, with sample prices.
            </p>
            <p>© {COPYRIGHT_YEAR} Evalative</p>
          </div>
          <p data-footer-credit="">{PHOTO_CREDIT_LINE}</p>
        </div>
      </div>
    </footer>
  );
}
