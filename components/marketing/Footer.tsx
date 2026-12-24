import Link from "next/link";
import DashboardLink from "./DashboardLink";
import Logo from "./Logo";
import { dashboardHref } from "./dashboard/links";
import { PHOTO_CREDIT_LINE } from "./photos";
import { COPYRIGHT_YEAR } from "./roadmapData";

/**
 * components/marketing/Footer.tsx
 *
 * The footer of every public page. The disclosure and the photo credits have
 * to stay. The year is a constant (roadmapData.ts), never new Date(): the pages
 * are built ahead of time.
 */

/** `isStatic`: a page without the site's scripts, which needs a plain <a>. */
interface FooterLink {
  label: string;
  href: string;
  isStatic?: boolean;
}

const GROUPS: readonly { title: string; links: readonly FooterLink[] }[] = [
  {
    title: "Product",
    links: [
      { label: "Sample dashboard", href: dashboardHref() },
      { label: "Sample comparison", href: "/#demo" },
      { label: "Tools", href: "/#tools" },
      { label: "Pricing", href: "/pricing" },
      { label: "One-time report", href: "/property-report" },
      { label: "3D flight", href: "/flight", isStatic: true },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "About", href: "/about" },
      { label: "For professionals", href: "/contact-sales" },
    ],
  },
  {
    title: "Help",
    links: [
      { label: "How it works", href: "/#how-it-works" },
      { label: "What you can do today", href: "/#works-today" },
      { label: "Questions and answers", href: "/faq" },
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Privacy Policy", href: "/privacy" },
      { label: "Terms of Service", href: "/terms" },
    ],
  },
];

function FooterItem({ label, href, isStatic }: FooterLink) {
  if (isStatic) return <a href={href}>{label}</a>;
  if (href.startsWith("/demo-dashboard")) return <DashboardLink href={href}>{label}</DashboardLink>;
  return <Link href={href}>{label}</Link>;
}

export default function Footer() {
  return (
    <footer data-site-footer="" className="site-footer">
      <div className="wrap">
        <div className="site-footer__top">
          <div className="site-footer__about">
            <Logo height={24} />
            <p>Compare buying, renting, selling, renovating and refinancing a home in the United States.</p>
          </div>
          <nav aria-label="Footer" className="site-footer__groups">
            {GROUPS.map(({ title, links }) => (
              <div key={title}>
                <h2>{title}</h2>
                <ul>
                  {links.map((link) => (
                    <li key={link.label}>
                      <FooterItem {...link} />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>
        <div className="site-footer__small">
          <p>
            Evalative is not a real estate brokerage, lender or appraiser and does not provide financial, legal or tax advice. Figures on this site come
            from a sample home, sample market data or numbers you type in. The 3D flight shows a demo home from a public 3D scan, with sample prices.
          </p>
          <p data-footer-credit="">{PHOTO_CREDIT_LINE}</p>
          <p>© {COPYRIGHT_YEAR} Evalative</p>
        </div>
      </div>
    </footer>
  );
}
