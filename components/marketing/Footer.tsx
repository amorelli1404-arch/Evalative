import Link from "next/link";
import Logo from "./Logo";
import { COPYRIGHT_YEAR, STAGE_FACTS } from "./roadmapData";
import { PHOTO_CREDIT_LINE } from "./chapters/photos";
import "./closing/footer.css";

/**
 * components/marketing/Footer.tsx
 *
 * Shared footer (design brief §2.14). Rendered on every page, so the
 * homepage anchors are written as "/#..." and work from anywhere. /tours
 * is a static HTML rewrite, so it gets a plain <a> (hard navigation), not
 * next/link. No contact details by founder decision.
 *
 * No hooks, so it can render as a server component. The copyright year is
 * a constant (COPYRIGHT_YEAR in roadmapData.ts), never new Date(): the
 * footer is also rendered inside prerendered client trees, and a computed
 * year would cause a hydration mismatch after New Year.
 *
 * It begins with the wordmark. On the homepage it has no ground of its own: it
 * stands on the photo of the last page (closing/LastPage.tsx, last-page.css).
 *
 * The status facts come from STAGE_FACTS, so they can't drift from the cover.
 * The credit line is PHOTO_CREDIT_LINE from photos.ts. `data-site-footer` is
 * what useActiveChapter watches to hide the rail; `data-hour` keeps the
 * header dark over it (Header.tsx useHourUnderBar).
 */
type FooterLink = { label: string; href: string; plain?: boolean };

const COLUMNS: { title: string; links: FooterLink[] }[] = [
  {
    title: "Company",
    links: [
      { label: "About", href: "/about" },
      { label: "Privacy", href: "/privacy" },
      { label: "Terms", href: "/terms" },
    ],
  },
  {
    title: "Product",
    links: [
      { label: "Pricing", href: "/#pricing" },
      { label: "Quick demo", href: "/#demo" },
      { label: "Sample verdict", href: "/#verdict" },
      { label: "Drone tours", href: "/#tours" },
      { label: "Drone tour demo", href: "/tours", plain: true },
    ],
  },
  {
    title: "Method",
    links: [
      { label: "How it works", href: "/#how-it-works" },
      { label: "Planned data sources", href: "/#method-sources-title" },
      { label: "What works today", href: "/#works-today" },
    ],
  },
];

/** What is real today, in the order it is read. */
const FACTS = [...STAGE_FACTS.slice(0, 3), { k: "Data", v: "Sample data" }, ...STAGE_FACTS.slice(3)];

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
              Evalative helps you decide whether to renovate, sell, rent or buy a home in the United States, and shows you the math. It is an early version
              that runs on sample data or your own numbers.
            </p>
          </div>
          <nav id="site-links" aria-label="Footer">
            {COLUMNS.map((col) => (
              <div key={col.title}>
                <p className="site-footer__name">{col.title}</p>
                <ul>
                  {col.links.map((l) => (
                    <li key={l.label}>{l.plain ? <a href={l.href}>{l.label}</a> : <Link href={l.href}>{l.label}</Link>}</li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        <dl data-footer-status="">
          {FACTS.map((f) => (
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
              come from a sample home, sample market data or numbers you type in. Tour listings and prices are made up for the demo.
            </p>
            <p>© {COPYRIGHT_YEAR} Evalative</p>
          </div>
          <p data-footer-credit="">{PHOTO_CREDIT_LINE}</p>
        </div>
      </div>
    </footer>
  );
}
