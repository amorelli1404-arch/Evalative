"use client";

import Link from "next/link";
import { MARKETING_COLORS as C, MARKETING_FONT as F } from "./tokens";
import Logo from "./Logo";

const COLUMNS = [
  {
    title: "Product",
    links: [
      { label: "How it works", href: "/#how-it-works" },
      { label: "Home tours", href: "/tours" },
      { label: "Pricing", href: "/pricing" },
      { label: "Roadmap", href: "/#roadmap" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "About", href: "/about" },
      { label: "FAQ", href: "/faq" },
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Terms", href: "/terms" },
      { label: "Privacy", href: "/privacy" },
    ],
  },
];

export default function Footer() {
  return (
    <footer className="mk-focus-dark w-full" style={{ backgroundColor: C.navy }}>
      <div className="mx-auto grid w-full max-w-7xl gap-12 px-5 pb-12 pt-16 sm:px-8 lg:grid-cols-[1.2fr_1fr] lg:px-12">
        <div className="max-w-[420px]">
          <Logo onDark />
          <p className="mt-5" style={{ fontFamily: F.sans, fontSize: "15px", lineHeight: 1.65, color: C.onDarkMuted }}>
            Independent, data-driven verdicts on renovating, selling, renting and buying a home in the United States.
            Refinancing is coming next.
          </p>
        </div>
        <nav aria-label="Footer navigation" className="grid grid-cols-2 gap-8 sm:grid-cols-3">
          {COLUMNS.map((col) => (
            <div key={col.title}>
              <p style={{ fontFamily: F.mono, fontSize: "11px", letterSpacing: "0.12em", textTransform: "uppercase", color: C.gold }}>{col.title}</p>
              <ul className="mt-4 space-y-3">
                {col.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className="link-sweep text-[14px]" style={{ fontFamily: F.sans, color: C.onDark }}>
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>

      <div style={{ borderTop: `1px solid ${C.navyHairline}` }}>
        <div className="mx-auto w-full max-w-7xl px-5 py-8 sm:px-8 lg:px-12">
          <p className="max-w-[880px] text-[12px] leading-relaxed" style={{ fontFamily: F.sans, color: "#8C8C8C" }}>
            Evalative provides estimates for information only. They are not appraisals, are not prepared by a licensed
            appraiser and do not comply with USPAP. Evalative is not a registered investment adviser, appraiser or real
            estate broker, and nothing on this site is financial, investment, legal or tax advice. Figures shown on this site
            are sample data unless stated otherwise. Consult a licensed professional before making a property decision.
          </p>
          <p className="mt-6 text-[12px]" style={{ fontFamily: F.mono, color: "#8C8C8C" }}>
            © {new Date().getFullYear()} Evalative
          </p>
        </div>
      </div>
    </footer>
  );
}
