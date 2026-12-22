import Link from "next/link";
import { MARKETING_COLORS as C, MARKETING_FONT as F } from "./tokens";
import Logo from "./Logo";
import { COPYRIGHT_YEAR, STAGE_FACTS } from "./roadmapData";
import { PHOTO_CREDIT_LINE } from "./chapters/photos";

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
 * On the homepage it goes on where the last picture ends (chapters/ChFaq.tsx):
 * inside .evening, dawn.css gives it the colour of the ground there. Low on
 * purpose, so that at the end of the page the city, the word and the street
 * stand above it on one screen.
 *
 * The status facts come from STAGE_FACTS, so they can't drift from the cover.
 * The credit line is PHOTO_CREDIT_LINE from photos.ts. `data-site-footer` is
 * what useActiveChapter watches to hide the rail; `data-quiet` keeps the
 * storm's flying houses off the text (voxels/storm.ts).
 */
type FooterLink = { label: string; href: string; plain?: boolean };

const COLUMNS: { title: string; links: FooterLink[] }[] = [
  {
    title: "Product",
    links: [
      { label: "Sample demo", href: "/#demo" },
      { label: "Sample report", href: "/#verdict" },
      { label: "Drone tours", href: "/#tours" },
      { label: "Drone tour demo", href: "/tours", plain: true },
      { label: "Pricing", href: "/#pricing" },
    ],
  },
  {
    title: "Method",
    links: [
      { label: "How it works", href: "/#how-it-works" },
      { label: "Planned data sources", href: "/#how-it-works" },
      { label: "What works today", href: "/#works-today" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "About", href: "/about" },
      { label: "Privacy", href: "/privacy" },
      { label: "Terms", href: "/terms" },
    ],
  },
];

/** What is real today, in the order it is read. */
const FACTS = [...STAGE_FACTS.slice(0, 3), { k: "Data", v: "Sample data" }, ...STAGE_FACTS.slice(3)];

const linkClass = "link-sweep inline-flex min-h-[44px] items-center text-[15px] font-medium [@media(pointer:fine)]:min-h-[32px]";
const small = { fontFamily: F.sans, fontSize: "13px", lineHeight: 1.6, color: C.onDarkMuted } as const;

export default function Footer() {
  return (
    <footer data-site-footer="" className="mk-focus-dark w-full" style={{ backgroundColor: `var(--footer-ground, ${C.navy})` }}>
      <div data-quiet="" className="mx-auto w-full max-w-[1200px] px-5 pb-6 pt-12 sm:px-8 lg:px-12">
        <div className="grid gap-x-12 gap-y-10 lg:grid-cols-[1.15fr_1.6fr]">
          <div className="max-w-[440px]">
            <p data-footer-logo="" className="mb-4">
              <Logo onDark />
            </p>
            <p style={{ fontFamily: F.sans, fontSize: "15px", lineHeight: 1.6, color: C.onDark, textWrap: "pretty" }}>
              Independent, formula-built verdicts on renovating, selling, renting and buying a home in the United States. Working prototype on sample
              data. Refinancing is planned, last in our build order.
            </p>
            <dl data-footer-status="" className="mt-6 flex flex-wrap gap-x-6 gap-y-1" style={small}>
              {FACTS.map((f) => (
                <div key={f.k} className="flex gap-2">
                  <dt>{f.k}</dt>
                  <dd style={{ fontWeight: 600, color: C.onDark }}>{f.v}</dd>
                </div>
              ))}
            </dl>
          </div>
          <nav aria-label="Footer" className="grid grid-cols-2 gap-x-8 gap-y-8 sm:grid-cols-3">
            {COLUMNS.map((col) => (
              <div key={col.title}>
                <p style={{ fontFamily: F.display, fontSize: "19px", fontWeight: 700, lineHeight: 1.2, color: C.gold }}>{col.title}</p>
                <ul className="mt-2">
                  {col.links.map((l) => (
                    <li key={l.label}>
                      {l.plain ? (
                        <a href={l.href} className={linkClass} style={{ fontFamily: F.sans, color: C.onDark }}>
                          {l.label}
                        </a>
                      ) : (
                        <Link href={l.href} className={linkClass} style={{ fontFamily: F.sans, color: C.onDark }}>
                          {l.label}
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        <div className="mt-8 grid gap-x-12 gap-y-5 md:grid-cols-[1.15fr_1.6fr]">
          <div className="max-w-[440px]">
            <p style={{ ...small, color: C.onDark }}>
              Evalative is not a real-estate brokerage, lender or appraiser and does not provide financial, legal or tax advice. Figures on this site are
              sample data on a sample home. Tour listings and prices are demo figures.
            </p>
            <p className="mt-2" style={small}>
              © {COPYRIGHT_YEAR} Evalative
            </p>
          </div>
          <p data-footer-credit="" style={small}>
            {PHOTO_CREDIT_LINE}
          </p>
        </div>
      </div>
    </footer>
  );
}
