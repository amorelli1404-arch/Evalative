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
 * v2 homepage (build-spec §4.5, §5.5): the status line (mono 12px,
 * onDarkMuted) is built from STAGE_FACTS, so it can't drift from the cover
 * ledger; it also carries NEXT and UPDATED, which the cover ledger drops
 * below 640px. The credit line is PHOTO_CREDIT_LINE from photos.ts.
 * `data-site-footer` is what useActiveChapter watches to hide the rail.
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

/** STAGE_FACTS value by key ("Stage", "Market", …); "" if the key is gone. */
function fact(key: string): string {
  return STAGE_FACTS.find((f) => f.k.toLowerCase() === key.toLowerCase())?.v ?? "";
}

/** "Working prototype · United States · Subscriptions: … · Sample data · Payments not live yet · Next: … · Updated Dec 2026" */
function statusLine(): string {
  const payments = fact("Payments");
  const next = fact("Next milestone");
  const updated = fact("Updated");
  return [
    fact("Stage"),
    fact("Market"),
    fact("Model"),
    "Sample data",
    payments ? `Payments ${payments.charAt(0).toLowerCase()}${payments.slice(1)}` : "",
    next ? `Next: ${next}` : "",
    updated ? `Updated ${updated}` : "",
  ]
    .filter(Boolean)
    .join(" · ");
}

const linkClass = "link-sweep inline-flex min-h-[44px] items-center text-[14px]";

export default function Footer() {
  return (
    <footer data-site-footer="" className="mk-focus-dark w-full" style={{ backgroundColor: C.navy }}>
      <div className="mx-auto grid w-full max-w-[1200px] gap-12 px-5 pb-12 pt-16 sm:px-8 lg:grid-cols-[1.2fr_1.5fr] lg:px-12">
        <div className="max-w-[420px]">
          <Logo onDark />
          <p className="mt-5" style={{ fontFamily: F.sans, fontSize: "15px", lineHeight: 1.65, color: C.onDarkMuted }}>
            Independent, formula-built verdicts on renovating, selling, renting and buying a home in the United States. Working prototype on sample data.
            Refinancing is planned, last in our build order.
          </p>
          <span
            className="mt-6 inline-block uppercase"
            style={{ fontFamily: F.mono, fontSize: "12px", fontWeight: 500, letterSpacing: "0.06em", lineHeight: 1.3, color: C.gold, border: "1px solid rgba(212,175,55,0.45)", borderRadius: 2, padding: "3px 8px" }}
          >
            Prototype
          </span>
        </div>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-x-8 gap-y-10 sm:grid-cols-3">
          {COLUMNS.map((col) => (
            <div key={col.title}>
              <p className="uppercase" style={{ fontFamily: F.mono, fontSize: "12px", fontWeight: 500, letterSpacing: "0.12em", color: C.gold }}>
                {col.title}
              </p>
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

      <div style={{ borderTop: `1px solid ${C.navyHairline}` }}>
        <div className="mx-auto w-full max-w-[1200px] px-5 py-8 sm:px-8 lg:px-12">
          <p className="max-w-[880px] text-[13px] leading-relaxed" style={{ fontFamily: F.sans, color: C.onDarkMuted }}>
            Evalative is not a real-estate brokerage, lender or appraiser and does not provide financial, legal or tax advice.
            Figures on this site are sample data on a sample home. Tour listings and prices are demo figures.
          </p>
          <p data-footer-status="" className="mt-4 max-w-[880px]" style={{ fontFamily: F.mono, fontSize: "12px", fontWeight: 500, letterSpacing: "0.02em", lineHeight: 1.6, color: C.onDarkMuted }}>
            {statusLine()}
          </p>
          <p data-footer-credit="" className="mt-4 max-w-[880px]" style={{ fontFamily: F.sans, fontSize: "12px", lineHeight: 1.6, color: C.onDarkMuted }}>
            {PHOTO_CREDIT_LINE}
          </p>
          <p className="mt-6 text-[12px]" style={{ fontFamily: F.mono, color: C.onDarkMuted }}>
            © {COPYRIGHT_YEAR} Evalative
          </p>
        </div>
      </div>
    </footer>
  );
}
