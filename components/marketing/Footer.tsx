"use client";

import Link from "next/link";
import { MARKETING_COLORS, MARKETING_FONT } from "./tokens";
import DisclaimerBanner from "../legal/DisclaimerBanner";
import TrustBadges from "./TrustBadges";

const LINKS = [
  { label: "About", href: "/about" },
  { label: "Pricing", href: "/pricing" },
  { label: "FAQ", href: "/faq" },
  { label: "Terms", href: "/terms" },
  { label: "Privacy", href: "/privacy" },
];

function LogoMark() {
  return (
    <div
      className="w-8 h-8 flex items-center justify-center shrink-0"
      style={{ backgroundColor: MARKETING_COLORS.navy, borderRadius: 6 }}
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={MARKETING_COLORS.cardIvory} strokeWidth="2">
        <path d="M3 11.5 12 4l9 7.5" />
        <path d="M5 10v9h14v-9" />
        <path d="M10 19v-5h4v5" />
      </svg>
    </div>
  );
}

export default function Footer() {
  return (
    <footer className="w-full" style={{ backgroundColor: MARKETING_COLORS.ivory }}>
      <div className="max-w-6xl mx-auto px-6 md:px-10 py-14 flex flex-col sm:flex-row sm:items-start justify-between gap-8">
        <div className="flex items-start gap-3 max-w-sm">
          <LogoMark />
          <div>
            <span style={{ fontFamily: MARKETING_FONT.sans, fontWeight: 700, fontSize: "16px", color: MARKETING_COLORS.ink }}>
              Evalative
            </span>
            <p className="mt-1 text-sm leading-relaxed" style={{ fontFamily: MARKETING_FONT.sans, color: MARKETING_COLORS.inkMuted }}>
              Independent, data-driven evaluations of your property decisions.
            </p>
          </div>
        </div>

        <nav aria-label="Footer navigation" className="flex flex-wrap gap-x-6 gap-y-2">
          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-sm transition-colors duration-150"
              style={{ fontFamily: MARKETING_FONT.sans, color: MARKETING_COLORS.inkMuted }}
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </div>

      <div style={{ borderTop: `1px solid ${MARKETING_COLORS.hairlineOnLight}` }}>
        <div className="max-w-6xl mx-auto px-6 md:px-10 py-8">
          <TrustBadges variant="light" />
        </div>
      </div>

      <div style={{ borderTop: `1px solid ${MARKETING_COLORS.hairlineOnLight}` }}>
        <div className="max-w-6xl mx-auto px-6 md:px-10 pt-6">
          <DisclaimerBanner variant="full" />
        </div>
        <div className="max-w-6xl mx-auto px-6 md:px-10 py-6">
          <span className="text-xs" style={{ fontFamily: MARKETING_FONT.mono, color: MARKETING_COLORS.inkMuted }}>
            © {new Date().getFullYear()} Evalative
          </span>
        </div>
      </div>
    </footer>
  );
}
